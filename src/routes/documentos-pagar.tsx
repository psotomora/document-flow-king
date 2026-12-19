import { FiltroFechas } from "@/components/comunes/FiltroFechas";
import { fechaEnPeriodo, type PeriodoFecha } from "@/lib/filtros-fecha";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CheckCircle2, FileDown, Pencil, Plus, Trash2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { puedeMarcarPagado } from "@/lib/pago-cash-flow";
import { validarPagoDocumento } from "@/lib/pago-documento-erogacion";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { BarraEstadoSincronizacion } from "@/components/comunes/BarraEstadoSincronizacion";
import { BotonActualizar } from "@/components/comunes/BotonActualizar";
import { SelectorFilas } from "@/components/comunes/SelectorFilas";
import { useFiltroGuardado, useFilasVisibles } from "@/lib/preferencias";
import { useCompaniaValida } from "@/hooks/use-compania-valida";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { DocumentoPorPagar, Moneda } from "@/data/tipos";
import { formatearFecha, formatearMoneda } from "@/lib/formato";
import { exportarExcel } from "@/lib/exportar";

export const Route = createFileRoute("/documentos-pagar")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Documentos por pagar | Aplix Cash Flow Insights" },
      {
        name: "description",
        content:
          "Documentos pendientes de pago a proveedores, con saldo, vencimiento y filtros por proveedor y periodo.",
      },
      { property: "og:title", content: "Documentos por pagar | Aplix Cash Flow Insights" },
      {
        property: "og:description",
        content: "Cuentas por pagar con saldo pendiente, del registro interno o del sistema externo.",
      },
    ],
  }),
  component: PaginaDocumentosPorPagar,
});

function PaginaDocumentosPorPagar() {
  const {
    filas: filasVisibles,
    estiloTabla,
    establecer: establecerFilas,
  } = useFilasVisibles("documentos-pagar");
  const {
    documentosPorPagar,
    documentosPagoFuenteExterna,
    companias,
    companiaActiva,
    puedeEditar,
    esAdministrador,
    eliminarDocumentoPorPagar,
    tipoCambio,
    usuario,
    hoy,
    preferencias,
    actualizarPreferencia,
  } = useApp();
  const estadoGuardado = preferencias["documentosPagar_estado"];
  const estado: "todos" | "pendientes" | "pagados" =
    estadoGuardado === "todos" || estadoGuardado === "pagados" ? estadoGuardado : "pendientes";

  const [proveedorBusqueda, setProveedorBusqueda] = useFiltroGuardado("documentos-pagar", "proveedorBusqueda", "");
  const [numeroBusqueda, setNumeroBusqueda] = useFiltroGuardado("documentos-pagar", "numeroBusqueda", "");
  const [moneda, setMoneda] = useFiltroGuardado<Moneda | "todas">("documentos-pagar", "moneda", "todas");
  const [periodo, setPeriodo] = useFiltroGuardado<PeriodoFecha>("documentos-pagar", "periodo", "rango");
  const [fechaInicio, setFechaInicio] = useFiltroGuardado("documentos-pagar", "fechaInicio", "");
  const [fechaFin, setFechaFin] = useFiltroGuardado("documentos-pagar", "fechaFin", "");
  const [nuevo, setNuevo] = useState(false);
  const [enEdicion, setEnEdicion] = useState<DocumentoPorPagar | null>(null);
  const [aMarcar, setAMarcar] = useState<DocumentoPorPagar | null>(null);

  const proveedorTexto = proveedorBusqueda.trim().toLowerCase();
  const numeroTexto = numeroBusqueda.trim().toLowerCase();
  const soloLectura = documentosPagoFuenteExterna;

  const filtrados = useMemo(
    () =>
      filtrarPorCompania(documentosPorPagar, companiaActiva).filter((d) => {
        if (estado === "pendientes" && d.saldo <= 0) return false;
        if (estado === "pagados" && d.saldo > 0) return false;
        if (moneda !== "todas" && d.moneda !== moneda) return false;
        if (proveedorTexto && !d.proveedor.toLowerCase().includes(proveedorTexto))
          return false;
        if (numeroTexto && !d.numero.toLowerCase().includes(numeroTexto)) return false;
        if (!fechaEnPeriodo(d.fecha, periodo, hoy, fechaInicio, fechaFin)) return false;
        return true;
      }),
    [
      documentosPorPagar,
      companiaActiva,
      estado,
      moneda,
      proveedorTexto,
      numeroTexto,
      periodo,
      fechaInicio,
      fechaFin,
      hoy,
    ],
  );

  const totalUSD = filtrados.filter((d) => d.moneda === "USD").reduce((s, d) => s + d.saldo, 0);
  const totalCRC = filtrados.filter((d) => d.moneda === "CRC").reduce((s, d) => s + d.saldo, 0);
  const totalConsolidadoUSD = totalUSD + (tipoCambio > 0 ? totalCRC / tipoCambio : 0);

  const exportar = () =>
    exportarExcel(
      "documentos-por-pagar",
      "Documentos por pagar",
      filtrados.map((d) => ({
        Compañía: companias.find((c) => c.id === d.companiaId)?.codigo ?? "",
        Proveedor: d.proveedor,
        Documento: d.numero,
        Tipo: d.tipo,
        Fecha: formatearFecha(d.fecha),
        Vence: d.fechaVence ? formatearFecha(d.fechaVence) : "",
        Moneda: d.moneda,
        Monto: d.monto,
        Saldo: d.saldo,
        "Pagado (Cash Flow)": d.pagadoCashFlow ? `Sí ${d.fechaPagoCashFlow ?? ""}`.trim() : "",
        "Saldo en origen": d.pagadoCashFlow ? (d.saldoOrigen ?? "") : "",
        Notas: d.notas ?? "",
      })),
      usuario.nombre,
    );

  return (
    <div className="space-y-6">
      <BarraEstadoSincronizacion entidad="documentosPagar" />
      <EncabezadoPagina
        titulo="Documentos por pagar"
        requerimiento="RF-006"
        descripcion="Documentos de proveedores con saldo pendiente de pago. Filtre por estado para ver pendientes, pagados o todos."
        acciones={
          <>
            <BotonActualizar />
            <Button variant="outline" size="sm" onClick={exportar} className="gap-1.5">
              <FileDown className="size-4" /> Exportar Excel
            </Button>
            {puedeEditar && !soloLectura ? (
              <Button size="sm" className="gap-1.5" onClick={() => setNuevo(true)}>
                <Plus className="size-4" /> Nuevo documento
              </Button>
            ) : null}
          </>
        }
      />

      {soloLectura ? (
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          Los documentos por pagar se están leyendo del sistema externo (SoftlandERP). En este modo
          la información es de solo lectura.
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
        <div className="space-y-1.5">
          <Label htmlFor="dp-proveedor">Proveedor</Label>
          <Input
            id="dp-proveedor"
            className="w-56"
            placeholder="Buscar proveedor…"
            value={proveedorBusqueda}
            onChange={(e) => setProveedorBusqueda(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dp-numero">N.º de documento</Label>
          <Input
            id="dp-numero"
            className="w-56"
            placeholder="Buscar n.º de documento…"
            value={numeroBusqueda}
            onChange={(e) => setNumeroBusqueda(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Estado</Label>
          <Select
            value={estado}
            onValueChange={(v) => actualizarPreferencia("documentosPagar_estado", v)}
          >
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              <SelectItem value="pendientes">Pendientes</SelectItem>
              <SelectItem value="pagados">Pagados</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Moneda</Label>
          <Select value={moneda} onValueChange={(v) => setMoneda(v as Moneda | "todas")}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="USD">USD</SelectItem>
              <SelectItem value="CRC">CRC</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <FiltroFechas id="dp-fechas" periodo={periodo} onPeriodoCambio={setPeriodo} desde={fechaInicio} hasta={fechaFin} onDesdeCambio={setFechaInicio} onHastaCambio={setFechaFin} />
        <div className="ml-auto flex gap-6 text-right">
          <div>
            <p className="text-xs text-muted-foreground">Saldo USD</p>
            <p className="font-mono font-semibold tabular-nums">
              {formatearMoneda(totalUSD, "USD")}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Saldo CRC</p>
            <p className="font-mono font-semibold tabular-nums">
              {formatearMoneda(totalCRC, "CRC")}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Consolidado USD</p>
            <p className="font-mono font-semibold tabular-nums">
              {formatearMoneda(totalConsolidadoUSD, "USD")}
            </p>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <SelectorFilas id="filas-documentos-pagar" filas={filasVisibles} onCambio={establecerFilas} />
      </div>

      <div
        style={estiloTabla}
        className="max-h-[var(--alto-tabla)] overflow-auto rounded-lg border border-border bg-card [&>div]:overflow-visible"
      >
        <Table>
          <TableHeader className="sticky top-0 z-20 bg-card shadow-sm [&_th]:bg-card">
            <TableRow>
              <TableHead>Compañía</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Pago (Cash Flow)</TableHead>
              <TableHead>Notas</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtrados.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="text-xs text-muted-foreground">
                  {companias.find((c) => c.id === d.companiaId)?.codigo}
                </TableCell>
                <TableCell>{d.proveedor}</TableCell>
                <TableCell className="font-medium">{d.numero}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{d.tipo}</TableCell>
                <TableCell className="whitespace-nowrap">{formatearFecha(d.fecha)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {d.fechaVence ? formatearFecha(d.fechaVence) : "—"}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums">
                  {formatearMoneda(d.monto, d.moneda)}
                </TableCell>
                <TableCell className="text-right font-mono font-semibold tabular-nums">
                  {formatearMoneda(d.saldo, d.moneda)}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <InterruptorEstadoPago documento={d} editable={puedeEditar} />
                  <CeldaPagoCashFlow
                    documento={d}
                    editable={puedeEditar}
                    onMarcar={() => setAMarcar(d)}
                  />
                </TableCell>
                <TableCell className="max-w-xs truncate text-muted-foreground">
                  {d.notas ?? "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {puedeEditar && !soloLectura ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Editar documento"
                      onClick={() => setEnEdicion(d)}
                    >
                      <Pencil className="size-4 text-muted-foreground" />
                    </Button>
                  ) : null}
                  {esAdministrador && !soloLectura ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar documento"
                      onClick={() => {
                        eliminarDocumentoPorPagar(d.id);
                        toast.success("Documento eliminado");
                      }}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
            {filtrados.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-muted-foreground">
                  No hay documentos para los filtros aplicados.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      {aMarcar ? <DialogoMarcaPago documento={aMarcar} onCerrar={() => setAMarcar(null)} /> : null}
      {nuevo ? <DialogoDocumento abierto onCerrar={() => setNuevo(false)} /> : null}
      {enEdicion ? (
        <DialogoDocumento abierto documento={enEdicion} onCerrar={() => setEnEdicion(null)} />
      ) : null}
    </div>
  );
}

function InterruptorEstadoPago({ documento: d, editable }: { documento: DocumentoPorPagar; editable: boolean }) {
  const { hoy, marcarPagoDocumento, quitarPagoDocumento } = useApp();
  const [guardando, setGuardando] = useState(false);
  if (!editable || !puedeMarcarPagado(d)) return null;
  const vinculado = Boolean(d.erogacionPagoId);
  return (
    <div className="mb-1.5 flex items-center gap-2" title={vinculado ? "Este pago tiene una erogación. Modifíquelo desde Pago del documento." : "Cambia el estado solo en Cash Flow, sin registrar movimientos bancarios."}>
      <Switch
        aria-label={`Estado pagado sin movimiento: ${d.tipo} ${d.numero}`}
        checked={d.pagadoCashFlow === true}
        disabled={guardando || vinculado}
        onCheckedChange={async (pagado) => {
          setGuardando(true);
          try {
            const ok = pagado ? await marcarPagoDocumento(d.id, hoy, null) : await quitarPagoDocumento(d.id, true);
            if (ok) toast.success(pagado ? "Documento marcado como pagado, sin movimiento bancario" : "Documento pendiente nuevamente");
          } finally { setGuardando(false); }
        }}
      />
      <span className="text-xs text-muted-foreground">{vinculado ? "Pagado con erogación" : "Pagado sin movimiento"}</span>
    </div>
  );
}

function CeldaPagoCashFlow({
  documento: d,
  editable,
  onMarcar,
}: {
  documento: DocumentoPorPagar;
  editable: boolean;
  onMarcar: () => void;
}) {
  if (d.pagadoCashFlow) {
    return (
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={!editable}
              onClick={onMarcar}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
            >
              <CheckCircle2 className="size-3.5" /> Pagado
              {d.fechaPagoCashFlow ? ` · ${formatearFecha(d.fechaPagoCashFlow)}` : ""}
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-xs">
            <p>Pagado en Cash Flow; el ERP aún reporta saldo de {formatearMoneda(d.saldoOrigen ?? 0, d.moneda)}.</p>
            {d.notaPagoCashFlow ? <p>Nota: {d.notaPagoCashFlow}</p> : null}
            {d.marcadoPor ? <p>Marcado por: {d.marcadoPor}</p> : null}
            {editable ? <p className="mt-1 opacity-80">Pulse para editar o quitar la marca.</p> : null}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }
  if (!editable || !puedeMarcarPagado(d)) return <span className="text-muted-foreground">—</span>;
  return (
    <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" onClick={onMarcar}>
      <CheckCircle2 className="size-3.5" /> Marcar pagado
    </Button>
  );
}

function DialogoMarcaPago({
  documento: d,
  onCerrar,
}: {
  documento: DocumentoPorPagar;
  onCerrar: () => void;
}) {
  const { hoy, bancos, erogaciones, esAdministrador, usuario, marcarPagoDocumento, quitarPagoDocumento } = useApp();
  const vinculada = erogaciones.find((e) => e.id === d.erogacionPagoId);
  const cuentas = bancos.filter((b) => b.companiaId === d.companiaId && b.activo);
  const [bancoId, setBancoId] = useState(vinculada?.bancoId ?? cuentas[0]?.id ?? "");
  const [numeroTransferencia, setNumeroTransferencia] = useState(vinculada?.numeroTransferencia ?? "");
  const [fecha, setFecha] = useState(d.fechaPagoCashFlow ?? hoy);
  const [nota, setNota] = useState(d.notaPagoCashFlow ?? "");
  const [guardando, setGuardando] = useState(false);
  const saldo = d.pagadoCashFlow ? (d.saldoOrigen ?? 0) : d.saldo;
  const monto = vinculada?.monto ?? saldo;
  const puedeModificar = !vinculada || esAdministrador || usuario.editarErogaciones !== false;
  const repetida = erogaciones.some((e) => e.companiaId === d.companiaId && e.id !== vinculada?.id && e.numeroTransferencia === numeroTransferencia.trim());

  const ejecutar = async (accion: () => Promise<boolean>, mensaje: string) => {
    setGuardando(true);
    const ok = await accion();
    setGuardando(false);
    if (ok) {
      toast.success(mensaje);
      onCerrar();
    }
  };

  return (
    <Dialog open onOpenChange={(v) => (v ? undefined : onCerrar())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{d.pagadoCashFlow ? "Pago del documento" : "Registrar pago del documento"}</DialogTitle>
          <DialogDescription>
            {d.proveedor} · {d.tipo} {d.numero}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mp-banco">Cuenta bancaria</Label>
            <Select value={bancoId} onValueChange={setBancoId} disabled={!puedeModificar}>
              <SelectTrigger id="mp-banco" className="w-full"><SelectValue placeholder="Seleccione cuenta" /></SelectTrigger>
              <SelectContent>{cuentas.map((b) => <SelectItem key={b.id} value={b.id}>{b.nombre}</SelectItem>)}</SelectContent>
            </Select>
            {!cuentas.length ? <p className="text-sm text-destructive">No hay cuentas bancarias activas en esta compañía.</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mp-transferencia">Número de transferencia</Label>
            <Input id="mp-transferencia" maxLength={40} value={numeroTransferencia} disabled={!puedeModificar} onChange={(e) => setNumeroTransferencia(e.target.value)} />
            {repetida ? <p className="text-sm text-destructive">La referencia ya está registrada; indique una distinta o agregue un sufijo.</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mp-monto">Monto a pagar ({d.moneda})</Label>
            <Input id="mp-monto" value={monto.toFixed(2)} readOnly />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mp-fecha">Fecha de pago</Label>
            <Input id="mp-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mp-nota">Nota (opcional)</Label>
            <Textarea
              id="mp-nota"
              maxLength={500}
              placeholder="Ej.: transferencia 80120, banco BAC"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          {d.pagadoCashFlow && (!d.erogacionPagoId || esAdministrador) ? (
            <Button
              variant="outline"
              className="sm:mr-auto"
              disabled={guardando}
              onClick={() => {
                if (d.erogacionPagoId && !window.confirm("¿Quitar el pago y eliminar su erogación? Se restablecerá el saldo bancario.")) return;
                void ejecutar(() => quitarPagoDocumento(d.id), "Pago retirado");
              }}
            >
              Quitar marca
            </Button>
          ) : null}
          <Button variant="outline" onClick={onCerrar} disabled={guardando}>
            Cancelar
          </Button>
          <Button
            disabled={guardando || !fecha || !puedeModificar || repetida || Boolean(validarPagoDocumento(d, { bancoId, numeroTransferencia, monto }, bancos))}
            onClick={() =>
              ejecutar(
                () => marcarPagoDocumento(d.id, fecha, nota.trim() || null, { bancoId, numeroTransferencia, monto }),
                "Pago guardado y erogación registrada",
              )
            }
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DialogoDocumento({
  abierto,
  documento,
  onCerrar,
}: {
  abierto: boolean;
  documento?: DocumentoPorPagar;
  onCerrar: () => void;
}) {
  const { companias, hoy, agregarDocumentoPorPagar, actualizarDocumentoPorPagar } = useApp();
  const [companiaId, setCompaniaId] = useState(documento?.companiaId ?? companias[0]?.id ?? "");
  useCompaniaValida(companias, companiaId, setCompaniaId);
  const [proveedor, setProveedor] = useState(documento?.proveedor ?? "");
  const [numero, setNumero] = useState(documento?.numero ?? "");
  const [tipo, setTipo] = useState(documento?.tipo ?? "FAC");
  const [fecha, setFecha] = useState(documento?.fecha ?? hoy);
  const [fechaVence, setFechaVence] = useState(documento?.fechaVence ?? hoy);
  const [moneda, setMoneda] = useState<Moneda>(documento?.moneda ?? "USD");
  const [monto, setMonto] = useState(documento ? String(documento.monto) : "");
  const [saldo, setSaldo] = useState(documento ? String(documento.saldo) : "");
  const [notas, setNotas] = useState(documento?.notas ?? "");

  const guardar = () => {
    if (!proveedor.trim() || !numero.trim()) {
      toast.error("Indique el proveedor y el número de documento.");
      return;
    }
    if (!(Number(monto) > 0)) {
      toast.error("El monto debe ser mayor que cero.");
      return;
    }
    const saldoFinal = saldo === "" ? Number(monto) : Number(saldo);
    if (!(saldoFinal >= 0)) {
      toast.error("El saldo no puede ser negativo.");
      return;
    }
    const datos = {
      companiaId,
      proveedor: proveedor.trim(),
      numero: numero.trim(),
      tipo: tipo.trim() || "FAC",
      fecha,
      fechaVence,
      moneda,
      monto: Number(monto),
      saldo: saldoFinal,
      notas: notas.trim() || null,
    };
    if (documento) {
      actualizarDocumentoPorPagar(documento.id, datos);
      toast.success("Documento actualizado");
    } else {
      agregarDocumentoPorPagar(datos);
      toast.success("Documento registrado");
    }
    onCerrar();
  };

  return (
    <Dialog open={abierto} onOpenChange={(v) => (v ? undefined : onCerrar())}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {documento ? "Editar documento por pagar" : "Registrar documento por pagar"}
          </DialogTitle>
          <DialogDescription>
            El saldo pendiente es el monto que aún no se le ha pagado al proveedor.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Compañía</Label>
            <Select value={companiaId} onValueChange={setCompaniaId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {companias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.codigo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-prov">Proveedor</Label>
            <Input id="dp-prov" value={proveedor} onChange={(e) => setProveedor(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-num">N.º de documento</Label>
            <Input id="dp-num" value={numero} onChange={(e) => setNumero(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-tipo">Tipo</Label>
            <Input id="dp-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-fecha">Fecha</Label>
            <Input
              id="dp-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-vence">Vence</Label>
            <Input
              id="dp-vence"
              type="date"
              value={fechaVence}
              onChange={(e) => setFechaVence(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Moneda</Label>
            <Select value={moneda} onValueChange={(v) => setMoneda(v as Moneda)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="CRC">CRC</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-monto">Monto</Label>
            <Input
              id="dp-monto"
              type="number"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dp-saldo">Saldo pendiente</Label>
            <Input
              id="dp-saldo"
              type="number"
              value={saldo}
              placeholder="Igual al monto si se deja vacío"
              onChange={(e) => setSaldo(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="dp-notas">Notas</Label>
            <Textarea id="dp-notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar documento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
