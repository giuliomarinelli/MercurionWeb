"""Windows owner command: restore existing tmpfs secrets, never start or recreate services.

Plan is the default and reads only the PUBLIC profile. With --execute the private
configuration and Cloudflare token are read locally and sent only over SSH stdin.
Existing active documents are checked and skipped, never overwritten/rotated.
"""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import shlex
import subprocess

SSH_OPTIONS = ['-o', 'StrictHostKeyChecking=yes', '-o', 'ClearAllForwardings=yes',
               '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=15']


def profile(path):
    value = json.loads(path.read_text(encoding='utf-8-sig'))
    required = {'schemaVersion', 'sshHost', 'serverRunId', 'applicationRunId',
                'serverRelease', 'applicationRelease', 'applicationCompose',
                'applicationProject', 'edgeContainer', 'edgeNetwork'}
    if set(value) != required or value['schemaVersion'] != 1:
        raise ValueError('public-profile-fields')
    for name in ('serverRunId', 'applicationRunId'):
        if not re.fullmatch('[a-f0-9]{32}', value[name]):
            raise ValueError('public-profile-run-id')
    for name in ('sshHost', 'applicationProject', 'edgeContainer', 'edgeNetwork'):
        if not re.fullmatch('[A-Za-z0-9_.@-]+', value[name]) or value[name].startswith('-'):
            raise ValueError('public-profile-name')
    for name in ('serverRelease', 'applicationRelease', 'applicationCompose'):
        path = PurePosixPath(value[name])
        if not path.is_absolute() or '..' in path.parts or not str(path).startswith('/opt/mercurion/releases/'):
            raise ValueError('public-profile-release-path')
    return value


def ssh(host, script, args=(), *, sudo=False, data=None, timeout=180):
    if sudo and data is not None:
        raise ValueError('sudo-and-secret-stdin-must-be-separate')
    command = shlex.join((['sudo', '--'] if sudo else []) + ['python3', '-B', '-c', script, *args])
    result = subprocess.run(['ssh', '-t' if sudo else '-T', *SSH_OPTIONS, host, command],
                            input=data, stdout=None if sudo else subprocess.PIPE, timeout=timeout)
    if result.returncode:
        raise RuntimeError('ssh-step-failed')
    return result.stdout


# Public guest operations. Import the existing installed receiver; do not rebuild
# server configuration formats, assign new identities, or initialize a database.
PREPARE = '''
import importlib,json,os,pathlib,sys,subprocess
kind,release,rid,edge,network=sys.argv[1:]
sys.path.insert(0,release+'/scripts/infrastructure')
m=importlib.import_module('preview_server_secrets' if kind=='servers' else 'preview_application_secrets')
root=m.BASE/rid
if os.path.lexists(root/'active'):
 m.inspect(rid); print(json.dumps(dict(component=kind,status='already-active')))
elif os.path.lexists(root):
 raise SystemExit('Incomplete secret directory: inspect before retry; no files removed')
else:
 if kind=='applications':
  import ipaddress
  item=json.loads(subprocess.check_output(['docker','inspect',edge]))[0]
  address=item['NetworkSettings']['Networks'][network]['IPAddress']
  ipaddress.IPv4Address(address)
 m.prepare(rid,os.environ['SUDO_USER']); print(json.dumps(dict(component=kind,status='prepared')))
 if kind=='applications':
  (root/'edge-address').write_text(address); (root/'edge-address').chmod(0o444)
'''
STATUS = '''
import importlib,json,sys
kind,release,rid=sys.argv[1:]
sys.path.insert(0,release+'/scripts/infrastructure')
m=importlib.import_module('preview_server_secrets' if kind=='servers' else 'preview_application_secrets')
if (m.BASE/rid/'active').exists():
 m.inspect(rid); status='already-active'
else: status='prepared'
value=dict(status=status)
if status=='prepared' and kind=='applications': value['edgeAddress']=(m.BASE/rid/'edge-address').read_text()
print(json.dumps(value))
'''
RECEIVE = '''
import importlib,sys
kind,release,rid=sys.argv[1:]
sys.path.insert(0,release+'/scripts/infrastructure')
m=importlib.import_module('preview_server_secrets' if kind=='servers' else 'preview_application_secrets')
m.receive(rid,sys.stdin.buffer)
'''
APPLY = '''
import importlib,json,sys
kind,release,rid=sys.argv[1:]
sys.path.insert(0,release+'/scripts/infrastructure')
m=importlib.import_module('preview_server_secrets' if kind=='servers' else 'preview_application_secrets')
m.apply(rid); m.inspect(rid)
print(json.dumps(dict(component=kind,status='restored',servicesStarted=False)))
'''
FILE_RECEIVER_PATH = Path(__file__).with_name('preview_file_secret.py')


def restore_file(host, role, data):
    # The rollout bundle imports profile() on its own; only the owner host runs
    # this receiver. Existing VM releases may predate the build-secret role.
    receiver = FILE_RECEIVER_PATH.read_text(encoding='utf-8')
    print('Phase: '+role+'-prepare', flush=True)
    ssh(host, receiver, [role, 'prepare'], sudo=True)
    state = ssh(host, receiver, [role, 'status']).strip()
    if state == b'active':
        return 'already-active'
    if state != b'prepared':
        raise ValueError('unexpected-secret-receiver-state')
    ssh(host, receiver, [role, 'receive'], data=data)
    ssh(host, receiver, [role, 'apply'], sudo=True)
    return 'restored'


def restore(settings, configuration, token_path):
    # Never called by --plan, tests use synthetic data and an injected SSH stub.
    import preview_application_bootstrap as applications
    from preview_server_bootstrap import payload as server_payload
    document = applications.load_configuration(configuration)
    token = token_path.read_bytes().strip()
    if not re.fullmatch(rb'[A-Za-z0-9=_+/-]{16,16384}', token):
        raise ValueError('cloudflare-token-file-invalid')
    servers = server_payload(document, settings['serverRunId'])
    for kind, prefix in (('servers', 'server'), ('applications', 'application')):
        args = [kind, settings[prefix+'Release'], settings[prefix+'RunId']]
        print('Phase: '+kind+'-prepare', flush=True)
        ssh(settings['sshHost'], PREPARE, [*args, settings['edgeContainer'], settings['edgeNetwork']], sudo=True)
        state = json.loads(ssh(settings['sshHost'], STATUS, args))
        if state['status'] == 'already-active':
            continue
        data = servers if kind == 'servers' else applications.payload(
            document, settings['applicationRunId'], state['edgeAddress'])
        ssh(settings['sshHost'], RECEIVE, args, data=data)
        ssh(settings['sshHost'], APPLY, args, sudo=True)
    restore_file(settings['sshHost'], 'cloudflare', token)
    license_key = document.get('angularBuildSecrets', {}).get('PRIMEUI_LICENSE_KEY')
    license_status = restore_file(settings['sshHost'], 'angular-build', license_key.encode('ascii')) if license_key else 'unconfigured'
    return dict(status='secrets-ready', primeUiLicense=license_status,
                servicesStarted=False, existingSecretsReplaced=False, valuesPrinted=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', type=Path, required=True)
    parser.add_argument('--configuration', type=Path)
    parser.add_argument('--cloudflare-token-file', type=Path)
    parser.add_argument('--execute', action='store_true')
    args = parser.parse_args()
    try:
        settings = profile(args.profile)
        if not args.execute:
            print(json.dumps(dict(status='plan', sshHost=settings['sshHost'],
                components=['servers', 'applications', 'cloudflare', 'angular-build (if configured)'],
                privateFilesRead=False, servicesStarted=False)))
            return
        if os.name != 'nt' or not all((args.configuration, args.cloudflare_token_file)):
            raise ValueError('windows-and-explicit-private-paths-required')
        print(json.dumps(restore(settings, args.configuration, args.cloudflare_token_file)))
    except Exception:
        print(json.dumps(dict(status='failed', detail='Review the last phase. No retry, cleanup or secret values printed.')))
        raise SystemExit(1) from None


if __name__ == '__main__':
    main()
