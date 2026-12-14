import { useState } from "react";
import { Loader2, Mail, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/contexto/AppContexto";
import {
  aplicarVariablesPlantilla,
  ASUNTO_ESTADO_DEFECTO,
  CUERPO_ESTADO_DEFECTO,
  MAX_ASUNTO_ESTADO,
  MAX_CUERPO_ESTADO,
  PARAM_PLANTILLA_ESTADO_ASUNTO,
  PARAM_PLANTILLA_ESTADO_CUERPO,
  validarPlantillaEstado,
} from "@/lib/plantilla-estado-cuenta";

const DATOS_EJEMPLO = {
  cliente: "Cliente de ejemplo",
  contacto: "María Rodríguez",
  compania: "Theronix, S. A.",
  fecha: "14/12/2026",
};

const VARIABLES = [
  ["{{cliente}}", "Nombre del cliente"],
  ["{{contacto}}", "Persona indicada en «Dirigido a»; si está vacío, usa el cliente"],
  ["{{compania}}", "Compañía seleccionada al enviar"],
  ["{{fecha}}", "Fecha de emisión"],
] as const;

/** Plantilla por empresa para el correo que acompaña el PDF del estado de cuenta. */
export function PlantillaCorreoEstadoCuenta() {
  const { esAdministrador, parametros, actualizarParametro } = useApp();
  const [asunto, setAsunto] = useState(
    parametros[PARAM_PLANTILLA_ESTADO_ASUNTO] || ASUNTO_ESTADO_DEFECTO,
  );
  const [cuerpo, setCuerpo] = useState(
    parametros[PARAM_PLANTILLA_ESTADO_CUERPO] || CUERPO_ESTADO_DEFECTO,
  );
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const error = validarPlantillaEstado(asunto, cuerpo);
    if (error) {
      toast.error(error);
      return;
    }
    setGuardando(true);
    const asuntoGuardado = await actualizarParametro(PARAM_PLANTILLA_ESTADO_ASUNTO, asunto.trim());
    const cuerpoGuardado = asuntoGuardado
      ? await actualizarParametro(PARAM_PLANTILLA_ESTADO_CUERPO, cuerpo.trim())
      : false;
    setGuardando(false);
    if (asuntoGuardado && cuerpoGuardado) toast.success("Plantilla de estado de cuenta guardada.");
  };

  return (
    <section
      aria-labelledby="plantilla-estado-titulo"
      className="rounded-lg border border-border bg-card p-4"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-md bg-primary/10 p-2 text-primary">
          <Mail className="size-5" aria-hidden />
        </div>
        <div>
          <h2 id="plantilla-estado-titulo" className="text-sm font-semibold text-foreground">
            Plantilla para estados de cuenta
          </h2>
          <p className="text-xs text-muted-foreground">
            Define el asunto y el mensaje del correo que acompaña el PDF. El mensaje adicional que
            se escriba al enviar se agregará después de esta plantilla.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.75fr)]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="plantilla-estado-asunto">Asunto</Label>
            <Input
              id="plantilla-estado-asunto"
              value={asunto}
              maxLength={MAX_ASUNTO_ESTADO}
              onChange={(e) => setAsunto(e.target.value)}
              disabled={!esAdministrador || guardando}
            />
            <p className="text-right text-xs text-muted-foreground">
              {asunto.length}/{MAX_ASUNTO_ESTADO}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="plantilla-estado-cuerpo">Mensaje</Label>
            <Textarea
              id="plantilla-estado-cuerpo"
              className="min-h-56 resize-y"
              value={cuerpo}
              maxLength={MAX_CUERPO_ESTADO}
              onChange={(e) => setCuerpo(e.target.value)}
              disabled={!esAdministrador || guardando}
            />
            <p className="text-right text-xs text-muted-foreground">
              {cuerpo.length}/{MAX_CUERPO_ESTADO} caracteres
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-foreground">Variables disponibles</p>
            <ul className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
              {VARIABLES.map(([variable, descripcion]) => (
                <li key={variable}>
                  <code className="font-mono text-foreground">{variable}</code>
                  <span className="block">{descripcion}</span>
                </li>
              ))}
            </ul>
          </div>
          {esAdministrador ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => void guardar()}
              disabled={guardando}
            >
              {guardando ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Guardar plantilla
            </Button>
          ) : (
            <p className="text-xs text-advertencia">
              Solo los administradores pueden modificar esta plantilla.
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-md border border-border bg-muted/30 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Vista previa de ejemplo
          </p>
          <p className="mt-3 break-words text-sm font-medium text-foreground">
            {aplicarVariablesPlantilla(asunto || ASUNTO_ESTADO_DEFECTO, DATOS_EJEMPLO)}
          </p>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {aplicarVariablesPlantilla(cuerpo || CUERPO_ESTADO_DEFECTO, DATOS_EJEMPLO)}
          </p>
        </div>
      </div>
    </section>
  );
}
