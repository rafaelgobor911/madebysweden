import type { Instrumentation } from "next";

/**
 * Server errors go to mbs.error_events (Phase 9): the panel lists them and the
 * report-errors job e-mails the admins. Node.js runtime only.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerError } = await import("./lib/monitoring/report");
  await reportServerError(error, request, context);
};
