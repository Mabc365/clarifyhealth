export type AiInvokeError = { message: string; status?: number };
// Do not transmit arbitrary user input during the temporary privacy hold.
export async function aiInvoke<T = any>(
  _name: string,
  _options: { body?: any; headers?: Record<string, string> } = {},
): Promise<{ data: T | null; error: AiInvokeError | null }> {
  return {data:null,error:{message:"AI tools are temporarily paused during our privacy review.",status:503}};
}
