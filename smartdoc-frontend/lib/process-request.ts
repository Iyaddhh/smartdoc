import type { ApiResponse } from "./api/types";

export interface ProcessIdentifiers { job_id: string; document_id: string }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAcceptedProcess<T>(response: ApiResponse<T>): response is ApiResponse<T & ProcessIdentifiers> & { data: T & ProcessIdentifiers } {
  const data = response.data as Partial<ProcessIdentifiers> | null;
  return response.httpStatus === 202 && response.success === true && !!data
    && typeof data.job_id === "string" && uuid.test(data.job_id)
    && typeof data.document_id === "string" && uuid.test(data.document_id);
}

export function isUncertainProcess(response: ApiResponse<unknown>) {
  return !!response.outcomeUnknown || response.httpStatus === undefined
    || response.httpStatus >= 500 || (response.httpStatus >= 200 && response.httpStatus < 300 && !isAcceptedProcess(response));
}

export const uncertainProcessMessage = "Status permintaan belum dapat dipastikan. Periksa riwayat dokumen sebelum memulai proses baru.";
