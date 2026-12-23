import { NextResponse } from "next/server";
import type { ApiError, ApiErrorCode, ApiSuccess } from "@/types/domain";
import { createRequestId } from "@/lib/utils";

export class AppError extends Error {
  public readonly code: ApiErrorCode;
  public readonly status: number;
  public readonly details?: unknown;
  public readonly retryable: boolean;

  constructor(
    code: ApiErrorCode,
    message: string,
    status = 400,
    options?: { details?: unknown; retryable?: boolean }
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = options?.details;
    this.retryable = options?.retryable ?? false;
  }
}

export function jsonSuccess<T>(data: T, status = 200, requestId = createRequestId()) {
  const body: ApiSuccess<T> = { data, meta: { requestId } };
  return NextResponse.json(body, { status });
}

export function jsonError(err: unknown, requestId = createRequestId()) {
  if (err instanceof AppError) {
    const body: ApiError = {
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
        retryable: err.retryable,
      },
      meta: { requestId },
    };
    return NextResponse.json(body, { status: err.status });
  }

  console.error("[UpwardRole API Error]", { requestId, err });

  const body: ApiError = {
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
      retryable: true,
    },
    meta: { requestId },
  };
  return NextResponse.json(body, { status: 500 });
}
