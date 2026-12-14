export const PARAM_PLANTILLA_ESTADO_ASUNTO = "correoEstadoCuentaAsunto";
export const PARAM_PLANTILLA_ESTADO_CUERPO = "correoEstadoCuentaCuerpo";

export const ASUNTO_ESTADO_DEFECTO = "Estado de cuenta · {{cliente}}";
export const CUERPO_ESTADO_DEFECTO = `Estimado(a) {{contacto}}:

Adjunto encontrará su estado de cuenta con el desglose de las facturas pendientes al {{fecha}}.

Cordialmente,
Administración Aplix
Theronix, S. A.`;

export const MAX_ASUNTO_ESTADO = 200;
export const MAX_CUERPO_ESTADO = 4000;

export interface DatosPlantillaEstado {
  cliente: string;
  contacto: string;
  compania: string;
  fecha: string;
}

/** Sustituye únicamente las variables documentadas, sin alterar el resto del texto. */
export function aplicarVariablesPlantilla(plantilla: string, datos: DatosPlantillaEstado): string {
  return plantilla.replace(
    /\{\{(cliente|contacto|compania|fecha)\}\}/gi,
    (_coincidencia, variable: string) =>
      datos[variable.toLowerCase() as keyof DatosPlantillaEstado],
  );
}

export function validarPlantillaEstado(asunto: string, cuerpo: string): string | null {
  if (!asunto.trim()) return "Indique el asunto de la plantilla.";
  if (!cuerpo.trim()) return "Indique el mensaje de la plantilla.";
  if (asunto.length > MAX_ASUNTO_ESTADO)
    return `El asunto no puede exceder ${MAX_ASUNTO_ESTADO} caracteres.`;
  if (cuerpo.length > MAX_CUERPO_ESTADO)
    return `El mensaje no puede exceder ${MAX_CUERPO_ESTADO} caracteres.`;
  return null;
}
