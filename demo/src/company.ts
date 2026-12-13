// The company the demo and widget speak for. Set VITE_COMPANY_NAME in demo/.env.local.
export const COMPANY_NAME: string = (import.meta.env.VITE_COMPANY_NAME as string | undefined)?.trim() || "Acme AI";
