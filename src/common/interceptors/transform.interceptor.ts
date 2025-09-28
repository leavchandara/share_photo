import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { StandardApiResponse } from "../interfaces/api-response.interface";

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, StandardApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler
  ): Observable<StandardApiResponse<T>> {
    const request = context.switchToHttp().getRequest();

    // Skip transformation for file download endpoints
    if (request.url.match(/\/api\/media\/[a-f0-9-]+$/)) {
      return next.handle();
    }

    return next.handle().pipe(
      map((data) => ({
        success: true,
        result: data,
        message: "Success",
      }))
    );
  }
}
