import { CombinedGraphQLErrors } from '@apollo/client/errors'

export type ApolloLike<T extends Record<string, unknown>> = {
  data?: T | null
  error?: Error
  errors?: ReadonlyArray<unknown> | null
}

export function graphQLErrorsOf<T extends Record<string, unknown>>(result: ApolloLike<T>): readonly unknown[] {
  if (CombinedGraphQLErrors.is(result.error)) return result.error.errors
  if (result.error) throw result.error
  return result.errors ?? []
}
