"""Guest side of the owner restore command. Only public code and role names travel in argv."""
import os
from pathlib import Path
import re
import stat
import sys

FILES = {
    'cloudflare': ('/run/mercurion-cloudflared', 'token', 65532, rb'[A-Za-z0-9=_+/-]{16,16384}'),
    'angular-build': ('/run/mercurion-preview-build', 'primeui-license', 0, rb'[!-~]{1,16384}'),
}


def require(condition):
    if not condition:
        raise ValueError('invalid-secret-or-file-state')


def owned(path, kind, owner, mode):
    info = path.lstat()
    require(kind(info.st_mode) and info.st_uid == owner and stat.S_IMODE(info.st_mode) == mode)
    return info


def transfer(role, phase):
    import pwd
    directory, name, uid, pattern = FILES[role]
    base = Path(directory)
    inbox, destination = base/'inbox', base/name
    mounts = Path('/proc/self/mountinfo').read_text().splitlines()
    require(any(line.split()[4] == '/run' and line.split(' - ')[1].startswith('tmpfs ') for line in mounts))
    require(not any(line.split()[4] == directory or line.split()[4].startswith(directory + '/') for line in mounts))
    if phase == 'prepare':
        base.mkdir(mode=0o711, exist_ok=True)
    owned(base, stat.S_ISDIR, 0, 0o711)
    if phase in ('prepare', 'status'):
        if os.path.lexists(destination):
            info = owned(destination, stat.S_ISREG, uid, 0o400)
            require(info.st_gid == uid and info.st_nlink == 1 and 0 < info.st_size <= 16384)
            print('active')
        elif phase == 'prepare':
            owner = pwd.getpwnam(os.environ['SUDO_USER'])
            inbox.mkdir(mode=0o700)
            os.chown(inbox, owner.pw_uid, owner.pw_gid)
            print('prepared')
        else:
            owned(inbox, stat.S_ISDIR, os.geteuid(), 0o700)
            print('prepared')
    elif phase == 'receive':
        owned(inbox, stat.S_ISDIR, os.geteuid(), 0o700)
        raw = sys.stdin.buffer.read(16385)
        require(re.fullmatch(pattern, raw))
        fd = os.open(inbox/name, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw)
    elif phase == 'apply':
        owner = pwd.getpwnam(os.environ['SUDO_USER'])
        owned(inbox, stat.S_ISDIR, owner.pw_uid, 0o700)
        os.chown(inbox, 0, 0)
        os.chmod(inbox, 0o500)
        source = inbox/name
        info = owned(source, stat.S_ISREG, owner.pw_uid, 0o600)
        require(info.st_nlink == 1 and 0 < info.st_size <= 16384)
        with source.open('rb') as stream:
            raw = stream.read(16385)
        require(re.fullmatch(pattern, raw))
        # Publish only a complete validated copy, without replacing an active file.
        pending = inbox/'validated'
        fd = os.open(pending, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o400)
        with os.fdopen(fd, 'wb') as stream:
            stream.write(raw)
            os.fchown(stream.fileno(), uid, uid)
        os.link(pending, destination)
        pending.unlink()
        source.unlink()
        inbox.rmdir()
        print('restored')
    else:
        raise ValueError('unknown-secret-phase')


if __name__ == '__main__':
    try:
        transfer(*sys.argv[1:])
    except (OSError, KeyError, ValueError):
        sys.exit('Secret restore failed. Check the last phase and file permissions.')
