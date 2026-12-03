// Passkeys (WebAuthn/FIDO2): comunicación con el autenticador del dispositivo.
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { api, hayApi } from "@/lib/api";
import type { Usuario } from "@/data/tipos";

export interface LlaveAcceso {
  id: string;
  nombre: string;
  creada: string;
  ultimoUso: string | null;
}

export const PASSKEY_CANCELADA = "Se canceló la llave de acceso o el dispositivo no respondió a tiempo.";
export const PASSKEY_SIN_SOPORTE = "Este navegador no admite llaves de acceso.";
export const PASSKEY_YA_REGISTRADA = "Este dispositivo ya tiene una llave de acceso registrada para su usuario.";

export const navegadorAdmitePasskeys = () => typeof window !== "undefined" && browserSupportsWebAuthn();

export function errorPasskey(error: unknown): Error {
  const nombre = (error as { name?: string } | null)?.name;
  if (nombre === "NotAllowedError" || nombre === "AbortError") return new Error(PASSKEY_CANCELADA);
  if (nombre === "InvalidStateError") return new Error(PASSKEY_YA_REGISTRADA);
  if (nombre === "NotSupportedError" || nombre === "SecurityError") return new Error(PASSKEY_SIN_SOPORTE);
  return error instanceof Error ? error : new Error(String(error));
}

type Opciones<T extends (...args: never[]) => unknown> = Parameters<T>[0]["optionsJSON"];
interface RespuestaOpciones<T> { desafioId: string; opciones: T }

export async function passkeysDisponibles(): Promise<boolean> {
  if (!hayApi() || !navegadorAdmitePasskeys()) return false;
  try {
    const r = await api<{ habilitado: boolean }>("/auth/passkeys/disponible", { sinToken: true });
    return r.habilitado;
  } catch {
    return false;
  }
}

export async function ingresarConPasskey(): Promise<{ token: string; usuario: Usuario }> {
  if (!navegadorAdmitePasskeys()) throw new Error(PASSKEY_SIN_SOPORTE);
  const { desafioId, opciones } = await api<RespuestaOpciones<Opciones<typeof startAuthentication>>>(
    "/auth/passkeys/opciones", { metodo: "POST", sinToken: true },
  );
  let respuesta;
  try {
    respuesta = await startAuthentication({ optionsJSON: opciones });
  } catch (error) {
    throw errorPasskey(error);
  }
  return api("/auth/passkeys/login", {
    metodo: "POST", cuerpo: { desafioId, respuesta }, sinToken: true,
  });
}

export async function registrarPasskey(contrasena: string, nombre: string): Promise<void> {
  if (!navegadorAdmitePasskeys()) throw new Error(PASSKEY_SIN_SOPORTE);
  const { desafioId, opciones } = await api<RespuestaOpciones<Opciones<typeof startRegistration>>>(
    "/auth/passkeys/opciones-registro", { metodo: "POST", cuerpo: { contrasena } },
  );
  let respuesta;
  try {
    respuesta = await startRegistration({ optionsJSON: opciones });
  } catch (error) {
    throw errorPasskey(error);
  }
  await api("/auth/passkeys", { metodo: "POST", cuerpo: { desafioId, respuesta, nombre } });
}

export function nombrePasskeySugerido(agente: string): string {
  const dispositivo = /iPhone/.test(agente) ? "iPhone"
    : /iPad/.test(agente) ? "iPad"
      : /Android/.test(agente) ? "Android"
        : /Mac OS X/.test(agente) ? "Mac"
          : /Windows/.test(agente) ? "Windows" : "Dispositivo";
  return `Llave de ${dispositivo}`;
}
