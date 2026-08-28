import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { traceClaimsImpl } from "./trace.server";

export const traceClaims = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ text: z.string().min(1).max(8000) }).parse(data))
  .handler(async ({ data }) => traceClaimsImpl(data.text));
