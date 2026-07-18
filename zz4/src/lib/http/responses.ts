import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { AppError, ValidationBoundaryError } from "@/lib/http/errors";

function normalizeError(error: unknown) {
  if (error instanceof ZodError) {
    return new ValidationBoundaryError("Request validation failed.", error.flatten());
  }

  if (error instanceof AppError) {
    return error;
  }

  return new AppError("Unexpected server error.", 500, "INTERNAL_SERVER_ERROR");
}

export async function handleRoute<T>(handler: () => Promise<T>) {
  try {
    const result = await handler();
    return NextResponse.json(result);
  } catch (error) {
    const normalized = normalizeError(error);

    return NextResponse.json(
      {
        error: normalized.code,
        message: normalized.message,
        details: normalized.details,
      },
      { status: normalized.statusCode },
    );
  }
}
