import { useCallback, useEffect, useState } from "react";
import { Fingerprint, KeyRound, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CampoContrasena } from "@/components/comunes/CampoContrasena";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PARAM_PASSKEYS_HABILITADAS, useApp } from "@/contexto/AppContexto";
import { api } from "@/lib/api";
import {
  errorPasskey,
  nombrePasskeySugerido,
  navegadorAdmitePasskeys,
  registrarPasskey,
  type LlaveAcceso,
} from "@/lib/passkeys";

const fecha = (valor: string | null) => valor
  ? new Date(valor).toLocaleString("es-CR", { dateStyle: "medium", timeStyle: "short", hour12: false })
  : "Nunca";

/** Activa Passkeys por empresa y permite a cada usuario administrar sus dispositivos. */
export function TarjetaSeguridad() {
  const { esAdministrador, modoApi, parametros, actualizarParametro } = useApp();
  const habilitado = parametros[PARAM_PASSKEYS_HABILITADAS] === "1";
  const [llaves, setLlaves] = useState<LlaveAcceso[] | null>(null);
  const [soporte, setSoporte] = useState(false);
  const [agregando, setAgregando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    if (!modoApi) return;
    try {
      setLlaves(await api<LlaveAcceso[]>("/auth/passkeys"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No fue posible consultar las llaves.");
      setLlaves([]);
    }
  }, [modoApi]);

  useEffect(() => {
    setSoporte(navegadorAdmitePasskeys());
    void cargar();
  }, [cargar]);

  const ejecutar = async (operacion: () => Promise<void>) => {
    setError("");
    setOcupado(true);
    try {
      await operacion();
    } catch (e) {
      setError(errorPasskey(e).message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section aria-labelledby="seguridad-titulo" className="space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-md bg-primary/10 p-2 text-primary"><ShieldCheck className="size-5" aria-hidden /></div>
        <div>
          <h2 id="seguridad-titulo" className="text-sm font-semibold text-foreground">Seguridad</h2>
          <p className="text-xs text-muted-foreground">Controle el ingreso sin contraseña y las llaves de sus dispositivos.</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3">
        <div className="space-y-1">
          <Label htmlFor="passkeys-habilitadas">Permitir ingreso con Passkeys</Label>
          <p className="max-w-2xl text-xs text-muted-foreground">
            Habilita huella, rostro, PIN del dispositivo o llaves físicas compatibles. Solo Súper Administradores y Administradores pueden cambiar esta opción.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{habilitado ? "Sí" : "No"}</span>
          <Switch
            id="passkeys-habilitadas"
            checked={habilitado}
            disabled={!esAdministrador}
            onCheckedChange={(valor) => {
              actualizarParametro(PARAM_PASSKEYS_HABILITADAS, valor ? "1" : "0");
              toast.success(valor ? "Passkeys habilitado para su empresa." : "Passkeys deshabilitado; el ingreso con contraseña sigue disponible.");
            }}
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-start gap-2">
          <Fingerprint className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
          <div>
            <h3 className="text-sm font-medium">Mis llaves de acceso</h3>
            <p className="text-xs text-muted-foreground">Cada llave es privada de su usuario y solo funciona en el dominio donde fue creada.</p>
          </div>
        </div>

        {!modoApi ? (
          <p className="text-xs text-muted-foreground">El registro de dispositivos está disponible cuando Cash Flow está conectado a SQL Server.</p>
        ) : !soporte ? (
          <p className="text-xs text-muted-foreground">Este navegador no admite Passkeys. Puede continuar usando su contraseña.</p>
        ) : (
          <>
            {llaves === null ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> Consultando llaves…</p>
            ) : llaves.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tiene llaves de acceso registradas.</p>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {llaves.map((llave) => (
                  <li key={llave.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{llave.nombre}</p>
                      <p className="text-xs text-muted-foreground">Creada {fecha(llave.creada)} · Último uso {fecha(llave.ultimoUso)}</p>
                    </div>
                    <Button
                      variant="ghost" size="icon" aria-label={`Eliminar ${llave.nombre}`}
                      title="Quita esta llave; ese dispositivo ya no podrá ingresar sin contraseña"
                      disabled={ocupado}
                      onClick={() => {
                        if (!window.confirm(`¿Eliminar la llave «${llave.nombre}»?`)) return;
                        void ejecutar(async () => {
                          await api(`/auth/passkeys/${encodeURIComponent(llave.id)}`, { metodo: "DELETE" });
                          toast.success("Llave de acceso eliminada.");
                          await cargar();
                        });
                      }}
                    ><Trash2 className="size-4" /></Button>
                  </li>
                ))}
              </ul>
            )}

            {habilitado && !agregando ? (
              <Button
                variant="outline" disabled={ocupado || llaves === null}
                onClick={() => {
                  setAgregando(true);
                  setNombre(nombrePasskeySugerido(navigator.userAgent));
                  setContrasena("");
                  setError("");
                }}
              ><KeyRound className="size-4" /> Agregar llave de acceso</Button>
            ) : null}

            {habilitado && agregando ? (
              <form className="space-y-3 rounded-md border border-border p-3" onSubmit={(e) => {
                e.preventDefault();
                void ejecutar(async () => {
                  await registrarPasskey(contrasena, nombre.trim());
                  setAgregando(false);
                  setContrasena("");
                  toast.success("Llave de acceso agregada.");
                  await cargar();
                });
              }}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="passkey-nombre">Nombre de la llave</Label>
                    <Input id="passkey-nombre" maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} required />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="passkey-contrasena">Contraseña actual</Label>
                    <CampoContrasena id="passkey-contrasena" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} required />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={ocupado || !contrasena || !nombre.trim()}>
                    {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Fingerprint className="size-4" />} Crear llave
                  </Button>
                  <Button type="button" variant="ghost" disabled={ocupado} onClick={() => { setAgregando(false); setContrasena(""); setError(""); }}>Cancelar</Button>
                </div>
              </form>
            ) : null}
          </>
        )}
        {error ? <p role="alert" className="whitespace-pre-line text-xs text-destructive">{error}</p> : null}
      </div>
    </section>
  );
}
