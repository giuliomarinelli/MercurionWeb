import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http'
import { ServerError } from '@apollo/client/errors'
import { catchError, throwError } from 'rxjs'

export const GRAPHQL_ENDPOINT = '/api/graphql'

// Apollo Angular converts status 0 to a generic Error. Preserve the status
// used by the scientific request scheduler when the network is unavailable.
export const preserveGraphqlNetworkFailure: HttpInterceptorFn = (request, next) => {
  if (request.url !== GRAPHQL_ENDPOINT) return next(request)

  return next(request).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return throwError(() => new ServerError(error.message, { response: Response.error(), bodyText: '' }))
    }
    return throwError(() => error)
  }))
}
