import { computed, Injectable, signal } from '@angular/core'
import type { TypedDocumentNode } from 'apollo-angular'
import { MercurionApollo } from './mercurion-apollo'
import { finalize, map, Observable, tap } from 'rxjs'
import {
  ArchiveExperimentExecutionDocument,
  ArchiveLabNotebookDocument,
  ArchiveNotebookExperimentDocument,
  CancelExperimentExecutionDocument,
  CompleteExperimentExecutionDocument,
  CreateExperimentExecutionDocument,
  CreateLabNotebookDocument,
  CreateNotebookExperimentDocument,
  CreateNotebookSectionDocument,
  GetAllNotebooksDocument,
  GetExperimentExecutionDocument,
  GetExperimentProtocolRevisionDocument,
  GetNotebookDetailDocument,
  GetNotebookExperimentDocument,
  GetNotebookSectionDocument,
  LinkMoleculeToExecutionDocument,
  LinkSynthesisToExecutionDocument,
  LinkSynthesisToExperimentDocument,
  ReorderExperimentExecutionsDocument,
  ReorderNotebookExperimentsDocument,
  ReorderNotebookSectionsDocument,
  StartExperimentExecutionDocument,
  UnlinkSynthesisFromExperimentDocument,
  UpdateExperimentExecutionDocument,
  UpdateLabNotebookDocument,
  UpdateNotebookExperimentDocument,
  UpdateNotebookSectionDocument,
} from '../../generated/graphql'
import {
  ExecutionTree, ExperimentTree, NotebookDelta, NotebookTree,
  ProtocolRevisionDetail, SectionTree
} from '../../Models/graphql/notebook/notebook.models'
import { extractGqlData } from './graphql-helpers/v1/extract-gql-data.helper'
import { GRAPHQL_QUERY_FETCH_POLICY } from './graphql-query-policy'

/**
 * DB-first Notebook v1 client.
 *
 * All operations originate from the static GraphQL catalog. No inline gql.
 * Snapshot reads are one-shot network-only. No silent/background subscriptions.
 */
@Injectable({ providedIn: 'root' })
export class NotebookService {
  private readonly _notebooks = signal<NotebookTree[]>([])
  private readonly _loading = signal(false)

  readonly notebooks = computed(() => this._notebooks())
  readonly loading = computed(() => this._loading())

  constructor(private readonly apollo: MercurionApollo) {}

  private read<T extends Record<string, unknown>, V extends Record<string, unknown>, K extends keyof T>(
    query: TypedDocumentNode<T, V>,
    field: K,
    variables: NoInfer<V>,
  ): Observable<T[K]> {
    return this.apollo.query<T, V>({
      query, variables,
      fetchPolicy: GRAPHQL_QUERY_FETCH_POLICY.mutableSnapshot,
    }).pipe(map(result => extractGqlData<T, K>(result, field, true) as T[K]))
  }

  private write<T extends Record<string, unknown>, V extends Record<string, unknown>, K extends keyof T>(
    mutation: TypedDocumentNode<T, V>,
    field: K,
    variables: NoInfer<V>,
  ): Observable<NonNullable<T[K]>> {
    return this.apollo.mutate<T, V>({
      mutation, variables,
    }).pipe(map(result => extractGqlData<T, K>(result, field)))
  }

  getAllNotebooks(): Observable<NotebookTree[]> {
    this._loading.set(true)
    return this.read(
      GetAllNotebooksDocument, 'labNotebooksByUser', {}
    ).pipe(
      tap(notebooks => this._notebooks.set(notebooks)),
      finalize(() => this._loading.set(false)),
    )
  }

  getNotebookById(id: string): Observable<NotebookTree | null> {
    return this.read(
      GetNotebookDetailDocument, 'labNotebook', { id }
    )
  }

  getSectionById(id: string): Observable<SectionTree | null> {
    return this.read(
      GetNotebookSectionDocument, 'notebookSection', { id }
    )
  }

  getExperimentById(id: string): Observable<ExperimentTree | null> {
    return this.read(
      GetNotebookExperimentDocument, 'notebookExperiment', { id }
    )
  }

  getExecutionById(id: string): Observable<ExecutionTree | null> {
    return this.read(
      GetExperimentExecutionDocument, 'experimentExecution', { id }
    )
  }

  getProtocolRevisionById(id: string): Observable<ProtocolRevisionDetail | null> {
    return this.read(
      GetExperimentProtocolRevisionDocument, 'experimentProtocolRevision', { id }
    )
  }

  createNotebook(title: string): Observable<{ id: string; title: string }> {
    return this.write(
      CreateLabNotebookDocument, 'createLabNotebook', { input: { title } }
    )
  }

  updateNotebook(id: string, changes: { title?: string; premiseDelta?: NotebookDelta | null }):
  Observable<{ id: string; title: string }> {
    return this.write(
      UpdateLabNotebookDocument, 'updateLabNotebook', { input: { id, ...changes } }
    )
  }

  archiveNotebook(id: string): Observable<{ id: string; archivedAt: string | null }> {
    return this.write(ArchiveLabNotebookDocument, 'archiveLabNotebook', { id })
  }

  createSection(notebookId: string, title: string): Observable<{ id: string; title: string }> {
    return this.write(CreateNotebookSectionDocument, 'createNotebookSection', { input: { notebookId, title } })
  }

  updateSection(id: string, changes: { title?: string; contentDelta?: NotebookDelta | null }):
  Observable<{ id: string; title: string }> {
    return this.write(UpdateNotebookSectionDocument, 'updateNotebookSection', { input: { id, ...changes } })
  }

  createExperiment(sectionId: string, title: string):
  Observable<{ id: string; title: string }> {
    return this.write(CreateNotebookExperimentDocument, 'createNotebookExperiment', { input: { sectionId, title } })
  }

  updateExperiment(id: string, changes: { title?: string; contentDelta?: NotebookDelta | null }):
  Observable<{ id: string; title: string }> {
    return this.write(UpdateNotebookExperimentDocument, 'updateNotebookExperiment', { input: { id, ...changes } })
  }

  archiveExperiment(id: string): Observable<{ id: string; archivedAt: string | null }> {
    return this.write(ArchiveNotebookExperimentDocument, 'archiveNotebookExperiment', { id })
  }

  createExecution(experimentId: string, title: string):
  Observable<{ id: string; title: string; status: string }> {
    return this.write(CreateExperimentExecutionDocument, 'createExperimentExecution', { input: { experimentId, title } })
  }

  updateExecution(id: string, changes: { title?: string; contentDelta?: NotebookDelta | null }):
  Observable<{ id: string; title: string; status: string }> {
    return this.write(UpdateExperimentExecutionDocument, 'updateExperimentExecution', { input: { id, ...changes } })
  }

  startExecution(id: string): Observable<ExecutionTree> {
    return this.write(
      StartExperimentExecutionDocument, 'startExperimentExecution', { id }
    )
  }

  completeExecution(id: string): Observable<ExecutionTree> {
    return this.write(
      CompleteExperimentExecutionDocument, 'completeExperimentExecution', { id }
    )
  }

  cancelExecution(id: string): Observable<ExecutionTree> {
    return this.write(
      CancelExperimentExecutionDocument, 'cancelExperimentExecution', { id }
    )
  }

  archiveExecution(id: string): Observable<{ id: string; archivedAt: string | null }> {
    return this.write(ArchiveExperimentExecutionDocument, 'archiveExperimentExecution', { id })
  }

  reorderSections(parentId: string, orderedIds: string[]): Observable<boolean> {
    return this.write(
      ReorderNotebookSectionsDocument, 'reorderNotebookSections', { input: { parentId, orderedIds } }
    )
  }

  reorderExperiments(parentId: string, orderedIds: string[]): Observable<boolean> {
    return this.write(
      ReorderNotebookExperimentsDocument, 'reorderNotebookExperiments', { input: { parentId, orderedIds } }
    )
  }

  reorderExecutions(parentId: string, orderedIds: string[]): Observable<boolean> {
    return this.write(
      ReorderExperimentExecutionsDocument, 'reorderExperimentExecutions', { input: { parentId, orderedIds } }
    )
  }

  linkSynthesisToExperiment(experimentId: string, synthesisId: string): Observable<boolean> {
    return this.write(
      LinkSynthesisToExperimentDocument, 'linkSynthesisToExperiment',
      { input: { experimentId, synthesisId } }
    )
  }

  unlinkSynthesisFromExperiment(experimentId: string, synthesisId: string): Observable<boolean> {
    return this.write(
      UnlinkSynthesisFromExperimentDocument, 'unlinkSynthesisFromExperiment',
      { input: { experimentId, synthesisId } }
    )
  }

  linkSynthesisToExecution(executionId: string, synthesisId: string, stepId?: string):
  Observable<boolean> {
    return this.write(
      LinkSynthesisToExecutionDocument, 'linkSynthesisToExecution',
      { input: { executionId, synthesisId, ...(stepId ? { stepId } : {}) } }
    )
  }

  linkMoleculeToExecution(executionId: string, moleculeId: string): Observable<boolean> {
    return this.write(
      LinkMoleculeToExecutionDocument, 'linkMoleculeToExecution',
      { input: { executionId, moleculeId } }
    )
  }

  /** Explicit reload; no unmanaged subscribe() or silent stale cache. */
  refreshNotebooks(): Observable<NotebookTree[]> {
    return this.getAllNotebooks()
  }
}
