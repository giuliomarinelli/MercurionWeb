import { Injectable } from '@angular/core'
import type { ApolloCache } from '@apollo/client/cache'

const USER_OWNED_QUERY_FIELDS = [
  'myMoleculeCollections',
  'myMoleculeCollectionsPaginated',
  'myMoleculeItems',
  'paginatedMoleculeCollectionItemsByCollection',
  'paginatedMoleculeCollectionItemsByUser',
  'labNotebooksByUser',
  'myTickets',
  'myTicketMessages',
  'myTicketDetail',
  'ticketsAsSupport',
  'ticketMessagesAsSupport'
] as const

export function clearMercurionUserCache(cache: ApolloCache): void {
  for (const fieldName of USER_OWNED_QUERY_FIELDS) {
    cache.evict({ id: 'ROOT_QUERY', fieldName })
  }
  cache.gc()
}

// Session changes can evict private reads even after the GraphQL route has closed.
@Injectable({ providedIn: 'root' })
export class GraphqlSessionCache {
  private cache?: ApolloCache

  attach(cache: ApolloCache): void {
    this.cache = cache
  }

  clear(): void {
    if (this.cache) clearMercurionUserCache(this.cache)
  }
}
