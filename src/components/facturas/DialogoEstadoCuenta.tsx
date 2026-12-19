import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { MensajeCorreo, separarMensajeCorreo } from "@/components/comunes/MensajeCorreo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApp } from "@/contexto/AppContexto";
import type { FacturaCalculada } from "@/lib/calculos";
import { api, ErrorApi } from "@/lib/api";
import { generarEstadoCuenta } from "@/lib/estado-cuenta";
import { formatearMoneda } from "@/lib/formato";
import { aplicarVariablesPlantilla, CUERPO_ESTADO_DEFECTO, MAX_CUERPO_ESTADO, PARAM_PLANTILLA_ESTADO_CUERPO } from "@/lib/plantilla-estado-cuenta";

/** RF: envío del estado de cuenta de un cliente en PDF por correo electrónico. */
export function DialogoEstadoCuenta({ facturas }: { facturas: FacturaCalculada[] }) {
  const { companias, companiaActiva, usuario, modoApi, parametros } = useApp();
  const [abierto, setAbierto] = useState(false);
  const [cliente, setCliente] = useState("");
  const [dirigido, setDirigido] = useState("");
  const [correo, setCorreo] = useState("");
  const [copia, setCopia] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mensajeEditado, setMensajeEditado] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [descargando, setDescargando] = useState(false);

  /** Clientes con saldo pendiente, con el total por moneda como referencia. */
  const clientes = useMemo(() => {
    const mapa = new Map<string, FacturaCalculada[]>();
    for (const f of facturas) {
      if (f.saldoPendiente <= 0.009) continue;
      const lista = mapa.get(f.cliente) ?? [];
      lista.push(f);
      mapa.set(f.cliente, lista);
    }
    return [...mapa.entries()]
      .map(([nombre, lista]) => ({ nombre, lista }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [facturas]);

  const seleccionadas = clientes.find((c) => c.nombre === cliente)?.lista ?? [];

  const nombreCompania =
    companiaActiva === "todas"
      ? (companias.map((c) => c.codigo).join(" · ") || "Aplix")
      : (companias.find((c) => c.id === companiaActiva)?.nombre ??
        companias.find((c) => c.id === companiaActiva)?.codigo ??
        "Aplix");

  const plantilla = parametros[PARAM_PLANTILLA_ESTADO_CUERPO] || CUERPO_ESTADO_DEFECTO;
  useEffect(() => {
    if (abierto && !mensajeEditado) {
      setMensaje(aplicarVariablesPlantilla(plantilla, {
        cliente,
        contacto: dirigido.trim() || cliente,
        compania: nombreCompania,
        fecha: new Date().toLocaleDateString("es-CR"),
      }));
    }
  }, [abierto, mensajeEditado, plantilla, cliente, dirigido, nombreCompania]);

  const cambiarAbierto = (valor: boolean) => {
    if (valor) {
      setMensajeEditado(false);
      setErrorEnvio(null);
    }
    setAbierto(valor);
  };

  const generar = async () => {
    return generarEstadoCuenta(cliente, seleccionadas, nombreCompania, usuario.nombre);
  };

  const descargar = async () => {
    if (!cliente) {
      toast.error("Seleccione el cliente.");
      return;
    }
    setDescargando(true);
    try {
      const pdf = await generar();
      const url = URL.createObjectURL(pdf.blob);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = pdf.nombreArchivo;
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No fue posible generar el PDF.");
    } finally {
      setDescargando(false);
    }
  };

  /** Correos digitados, separados por punto y coma (o coma). */
  const destinatarios = useMemo(
    () =>
      correo
        .split(/[;,]/)
        .map((c) => c.trim())
        .filter(Boolean),
    [correo],
  );
  const copias = useMemo(
    () => copia.split(/[;,]/).map((c) => c.trim()).filter(Boolean),
    [copia],
  );

  const enviar = async () => {
    if (!cliente) {
      toast.error("Seleccione el cliente.");
      return;
    }
    const invalidos = destinatarios.filter((c) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c));
    if (destinatarios.length === 0 || invalidos.length > 0) {
      toast.error(
        invalidos.length > 0
          ? `Revise el correo: ${invalidos[0]}`
          : "Indique al menos un correo de destinatario.",
      );
      return;
    }
    if (!modoApi) {
      toast.error("El envío de correo requiere la conexión con el servidor. Descargue el PDF.");
      return;
    }
    const copiaInvalida = copias.find((c) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c));
    if (copiaInvalida) {
      toast.error(`Revise el correo de copia: ${copiaInvalida}`);
      return;
    }
    if (mensaje.length > MAX_CUERPO_ESTADO) {
      toast.error(`El mensaje no puede exceder ${MAX_CUERPO_ESTADO} caracteres.`);
      return;
    }
    setEnviando(true);
    setErrorEnvio(null);
    try {
      const pdf = await generar();
      const r = await api<{ mensaje: string }>("/correo/estado-cuenta", {
        metodo: "POST",
        cuerpo: {
          destinatario: destinatarios.join(";"),
          copia: copias.join(";"),
          cliente,
          dirigido: dirigido.trim() || null,
          cuerpoPersonalizado: mensaje,
          compania: nombreCompania,
          documentos: seleccionadas.length,
          nombreArchivo: pdf.nombreArchivo,
          archivoBase64: pdf.base64,
        },
      });
      toast.success(r.mensaje);
      setAbierto(false);
      setCorreo("");
      setCopia("");
      setDirigido("");
      setMensaje("");
    } catch (e) {
      const texto =
        e instanceof ErrorApi || e instanceof Error
          ? e.message
          : "No fue posible enviar el correo.";
      setErrorEnvio(texto);
      toast.error(separarMensajeCorreo(texto).resumen);
    } finally {
      setEnviando(false);
    }
  };


  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Mail className="size-4" /> Envío de estados de cuenta
        </Button>
      </DialogTrigger>
      <DialogContent className="w-max min-w-[min(32rem,calc(100vw-2rem))] max-w-[min(64rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Envío de estados de cuenta</DialogTitle>
          <DialogDescription>
            Genera un PDF con el logo de Aplix, el nombre del cliente, la fecha de emisión y el
            desglose de sus facturas pendientes.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4 [&>div]:min-w-0">
          <div className="space-y-1.5">
            <Label>Cliente</Label>
            <Select value={cliente} onValueChange={setCliente}>
              <SelectTrigger className="h-auto min-h-9 w-full min-w-0 gap-2 whitespace-normal text-left [&>span]:min-w-0 [&>span]:flex-1 [&>span]:line-clamp-none [&>span]:whitespace-normal [&>span]:[overflow-wrap:anywhere] [&>svg]:shrink-0" title={cliente || undefined} aria-label="Cliente">
                <SelectValue placeholder="Seleccione el cliente" />
              </SelectTrigger>
              <SelectContent className="w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)]">
                {clientes.map((c) => (
                  <SelectItem key={c.nombre} value={c.nombre} className="min-w-0 whitespace-normal [&>span]:[overflow-wrap:anywhere]">
                    {c.nombre} · {c.lista.length} doc.
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {clientes.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No hay clientes con saldo pendiente para los datos cargados.
              </p>
            ) : null}
          </div>

          {seleccionadas.length > 0 ? (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-xs">
              <p className="font-medium text-foreground">{seleccionadas.length} factura(s) incluidas</p>
              <p className="mt-1 text-muted-foreground">
                {(["USD", "CRC"] as const)
                  .map((m) => {
                    const saldo = seleccionadas
                      .filter((f) => f.moneda === m)
                      .reduce((s, f) => s + Math.max(f.saldoPendiente, 0), 0);
                    return saldo > 0 ? `Saldo ${m}: ${formatearMoneda(saldo, m)}` : "";
                  })
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="ec-dirigido">Dirigido a</Label>
            <Input
              id="ec-dirigido"
              value={dirigido}
              onChange={(e) => setDirigido(e.target.value)}
              placeholder="Nombre de la persona"
            />
            <p className="text-xs text-muted-foreground">
              Aparece en el saludo del correo. Si se deja vacío se dirige al cliente.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ec-correo">Correos de los destinatarios</Label>
            <Input
              id="ec-correo"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="cliente@empresa.com; contabilidad@empresa.com"
            />
            <p className="text-xs text-muted-foreground">
              Puede indicar varios correos separados por coma (,) o punto y coma (;).
              {destinatarios.length > 1 ? ` Se enviará a ${destinatarios.length} destinatarios.` : ""}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ec-copia">Copia (CC)</Label>
            <Input id="ec-copia" value={copia} onChange={(e) => setCopia(e.target.value)}
              placeholder="administracion@empresa.com, contabilidad@empresa.com" />
            <p className="text-xs text-muted-foreground">
              Opcional. Separe los correos por coma (,) o punto y coma (;). Las copias serán visibles para los destinatarios.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ec-mensaje">Mensaje adicional</Label>
            <Textarea
              id="ec-mensaje"
              value={mensaje}
              maxLength={MAX_CUERPO_ESTADO}
              rows={8}
              onChange={(e) => { setMensajeEditado(true); setMensaje(e.target.value); }}
              placeholder="Texto que se incluirá en el cuerpo del correo (opcional)"
            />
            <p className="text-xs text-muted-foreground">
              {mensaje.length}/{MAX_CUERPO_ESTADO} caracteres. Texto sugerido de Parámetros → Notificaciones;
              puede editarlo para este envío sin modificar la plantilla guardada.
            </p>
          </div>

          {errorEnvio ? <MensajeCorreo ok={false} mensaje={errorEnvio} /> : null}
        </div>

        <DialogFooter className="gap-2 sm:flex-wrap">
          <Button variant="outline" onClick={descargar} disabled={descargando || !cliente}>
            {descargando ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Descargar PDF
          </Button>
          <Button onClick={enviar} disabled={enviando || !cliente}>
            {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Enviar por correo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
