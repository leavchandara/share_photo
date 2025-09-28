export interface StandardApiResponse<T = any> {
  success: boolean;
  result: T;
  message: string;
  error?: Record<string, any>;
}
