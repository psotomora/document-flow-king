import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeftRight, Coins, FileDown, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { SelectorFilas } from "@/components/comunes/SelectorFilas";
import { useFilasVisibles } from "@/lib/preferencias";
import { TarjetaIndicador } from "@/components/comunes/TarjetaIndicador";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { Banco, Moneda, Transferencia } from "@/data/tipos";
import { calcularSaldosPorBanco, totalizarSaldos } from "@/lib/calculos";
import {
  calcularMontoDestino,
  monedaDestinoTransferencia,
  requiereTipoCambio,
  validarConversionTransferencia,
} from "@/lib/transferencias";
import { formatearFecha, formatearMoneda, formatearNumero } from "@/lib/formato";
import { exportarExcel } from "@/lib/exportar";

export const Route = createFileRoute("/bancos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Saldo disponible por banco | Aplix Cash Flow Insights" },
      {
        name: "description",
        content:
          "Saldo inicial, pagos recibidos, erogaciones, transferencias y saldo neto por cuenta bancaria, separado por moneda.",
      },
      { property: "og:title", content: "Saldo disponible por banco | Aplix Cash Flow Insights" },
      {
        property: "og:description",
        content: "Disponibilidad real de efectivo en cada cuenta bancaria.",
      },
    ],
  }),
  component: PaginaBancos,
});

function PaginaBancos() {
  const {
    filas: filasVisibles,
    estiloTabla,
    establecer: establecerFilas,
  } = useFilasVisibles("bancos");
  const {
    bancos,
    pagos,
    erogaciones,
    transferencias,
    companiaActiva,
    companias,
    usuario,
    tipoCambio,
    esAdministrador,
    puedeEditar,
    actualizarBanco,
    agregarTransferencia,
    eliminarTransferencia,
    actualizarTransferencia,
  } = useApp();
  const [transferenciaEnEdicion, setTransferenciaEnEdicion] = useState<Transferencia | null>(null);
  const puedeEditarTransferencias =
    esAdministrador || (puedeEditar && usuario.editarTransferencias === true);
  const conAcciones = esAdministrador || puedeEditarTransferencias;
  const [enEdicion, setEnEdicion] = useState<Banco | null>(null);
  const [nuevaTransferencia, setNuevaTransferencia] = useState(false);

  const visibles = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);

  const saldos = useMemo(
    () => ({
      USD: calcularSaldosPorBanco(visibles, pagos, erogaciones, "USD", transferencias),
      CRC: calcularSaldosPorBanco(visibles, pagos, erogaciones, "CRC", transferencias),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bancos, pagos, erogaciones, transferencias, companiaActiva],
  );

  const totalUSD = totalizarSaldos(saldos.USD).saldoNeto;
  const totalCRC = totalizarSaldos(saldos.CRC).saldoNeto;
  const equivalenteUSD = tipoCambio > 0 ? totalCRC / tipoCambio : 0;
  const consolidadoUSD = totalUSD + equivalenteUSD;

  const nombreBanco = (id: string) => bancos.find((b) => b.id === id)?.nombre ?? id;
  const codigoCompania = (id: string) => companias.find((c) => c.id === id)?.codigo ?? id;

  /** Transferencias visibles según la compañía activa (origen o destino). */
  const movimientos = useMemo(
    () =>
      transferencias
        .filter(
          (t) =>
            companiaActiva === "todas" ||
            t.companiaOrigenId === companiaActiva ||
            t.companiaDestinoId === companiaActiva,
        )
        .slice()
        .sort((a, b) => (a.fecha < b.fecha ? 1 : -1)),
    [transferencias, companiaActiva],
  );

  const exportar = (moneda: Moneda) =>
    exportarExcel(
      `saldo-por-banco-${moneda.toLowerCase()}`,
      `Saldos ${moneda}`,
      saldos[moneda].map((s) => ({
        Compañía: companias.find((c) => c.id === s.companiaId)?.codigo ?? "",
        Banco: s.nombre,
        "Saldo inicial": s.saldoInicial,
        "Pagos recibidos": s.pagosRecibidos,
        "Saldo actual": s.saldoActual,
        Erogaciones: s.erogaciones,
        Transferencias: s.transferencias,
        "Saldo disponible": s.saldoNeto,
      })),
      usuario.nombre,
    );

  const exportarTransferencias = () =>
    exportarExcel(
      "transferencias-entre-bancos",
      "Transferencias",
      movimientos.map((t) => ({
        Fecha: t.fecha,
        Referencia: t.referencia,
        "Compañía origen": codigoCompania(t.companiaOrigenId),
        "Banco origen": nombreBanco(t.cuentaOrigenId),
        "Compañía destino": codigoCompania(t.companiaDestinoId),
        "Banco destino": nombreBanco(t.cuentaDestinoId),
        Moneda: t.moneda,
        Monto: t.monto,
        "Moneda destino": monedaDestinoTransferencia(t),
        "Monto destino": calcularMontoDestino(t),
        "Tipo de cambio de referencia": requiereTipoCambio(t) ? t.tipoCambioReferencia ?? "" : "",
        Comentarios: t.comentarios ?? "",
      })),
      usuario.nombre,
    );

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Saldo disponible por banco"
        requerimiento="RF-008"
        descripcion="Saldo disponible = saldo inicial + pagos recibidos − erogaciones ± transferencias entre bancos. Los montos en dólares y en colones nunca se mezclan."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaIndicador
          titulo="Saldo disponible USD"
          valor={formatearMoneda(totalUSD, "USD")}
          detalle="Suma de cuentas en dólares"
        />
        <TarjetaIndicador
          titulo="Saldo disponible CRC"
          valor={formatearMoneda(totalCRC, "CRC")}
          detalle="Suma de cuentas en colones"
        />
        <TarjetaIndicador
          titulo="Colones en USD"
          valor={formatearMoneda(equivalenteUSD, "USD")}
          detalle={`Tipo de cambio ₡${formatearNumero(tipoCambio)}`}
        />
        <TarjetaIndicador
          titulo="Consolidado en USD"
          valor={formatearMoneda(consolidadoUSD, "USD")}
          detalle="Dólares + colones convertidos"
          tono="primario"
          icono={<Coins className="size-4" />}
        />
      </div>

      {puedeEditar ? (
        <div className="flex justify-end">
          <Button size="sm" className="gap-1.5" onClick={() => setNuevaTransferencia(true)}>
            <ArrowLeftRight className="size-4" /> Nueva transferencia
          </Button>
        </div>
      ) : null}

      <div className="space-y-8">
        {(["USD", "CRC"] as Moneda[]).map((moneda) => {
          const filas = saldos[moneda];
          const total = totalizarSaldos(filas);
          return (
            <section key={moneda} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground">
                  {moneda === "USD" ? "Dólares (USD)" : "Colones (CRC)"}
                </h2>
                <div className="flex items-center gap-3">
                  <SelectorFilas
                    id={`filas-bancos-${moneda}`}
                    filas={filasVisibles}
                    onCambio={establecerFilas}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => exportar(moneda)}
                  >
                    <FileDown className="size-4" /> Exportar Excel
                  </Button>
                </div>
              </div>
              <div
                style={estiloTabla}
                className="max-h-[var(--alto-tabla)] overflow-auto rounded-lg border border-border bg-card [&>div]:overflow-visible"
              >
                <Table>
                  <TableHeader className="sticky top-0 z-20 bg-card shadow-sm [&_th]:bg-card">
                    <TableRow>
                      <TableHead>Banco</TableHead>
                      <TableHead>Compañía</TableHead>
                      <TableHead className="text-right">Saldo inicial</TableHead>
                      <TableHead className="text-right">Pagos recibidos</TableHead>
                      <TableHead className="text-right">Saldo actual</TableHead>
                      <TableHead className="text-right">Erogaciones</TableHead>
                      <TableHead className="text-right">Transferencias</TableHead>
                      <TableHead className="text-right">Saldo disponible</TableHead>
                      {esAdministrador ? (
                        <TableHead className="w-16 text-right">Editar</TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filas.map((s) => (
                      <TableRow key={s.bancoId}>
                        <TableCell className="font-medium">{s.nombre}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {companias.find((c) => c.id === s.companiaId)?.codigo}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(s.saldoInicial, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-exito">
                          {formatearMoneda(s.pagosRecibidos, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(s.saldoActual, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-destructive">
                          −{formatearMoneda(s.erogaciones, moneda)}
                        </TableCell>
                        <TableCell
                          className={`text-right font-mono tabular-nums ${
                            s.transferencias < 0 ? "text-destructive" : "text-exito"
                          }`}
                        >
                          {s.transferencias === 0
                            ? formatearMoneda(0, moneda)
                            : `${s.transferencias > 0 ? "+" : "−"}${formatearMoneda(
                                Math.abs(s.transferencias),
                                moneda,
                              )}`}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">
                          {formatearMoneda(s.saldoNeto, moneda)}
                        </TableCell>
                        {esAdministrador ? (
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar saldos de ${s.nombre}`}
                              onClick={() =>
                                setEnEdicion(bancos.find((b) => b.id === s.bancoId) ?? null)
                              }
                            >
                              <Pencil className="size-4" />
                            </Button>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                    {filas.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={esAdministrador ? 9 : 8}
                          className="py-10 text-center text-muted-foreground"
                        >
                          No hay cuentas bancarias activas para la compañía seleccionada.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                  {filas.length ? (
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2}>Total {moneda}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(total.saldoInicial, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(total.pagosRecibidos, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(total.saldoActual, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          −{formatearMoneda(total.erogaciones, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatearMoneda(total.transferencias, moneda)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">
                          {formatearMoneda(total.saldoNeto, moneda)}
                        </TableCell>
                        {esAdministrador ? <TableCell /> : null}
                      </TableRow>
                    </TableFooter>
                  ) : null}
                </Table>
              </div>
            </section>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-foreground">Transferencias entre bancos</h2>
            <p className="text-sm text-muted-foreground">
              El monto se rebaja de la cuenta de origen y se suma a la de destino. Entre monedas,
              el abono se calcula con el tipo de cambio de referencia indicado.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={exportarTransferencias}
              disabled={movimientos.length === 0}
            >
              <FileDown className="size-4" /> Exportar Excel
            </Button>
          </div>
        </div>
        <div className="overflow-auto rounded-lg border border-border bg-card">
          <Table>
            <TableHeader className="bg-card [&_th]:bg-card">
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Referencia</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Destino</TableHead>
                <TableHead>Comentarios</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                {conAcciones ? <TableHead className="w-24 text-right">Acciones</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimientos.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="whitespace-nowrap">{formatearFecha(t.fecha)}</TableCell>
                  <TableCell className="font-medium">{t.referencia}</TableCell>
                  <TableCell>
                    {nombreBanco(t.cuentaOrigenId)}
                    <span className="ml-1 text-xs text-muted-foreground">
                      {codigoCompania(t.companiaOrigenId)}
                    </span>
                  </TableCell>
                  <TableCell>
                    {nombreBanco(t.cuentaDestinoId)}
                    <span className="ml-1 text-xs text-muted-foreground">
                      {codigoCompania(t.companiaDestinoId)}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[18rem] truncate text-sm text-muted-foreground">
                    {t.comentarios ?? ""}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatearMoneda(t.monto, t.moneda)}
                    {requiereTipoCambio(t) ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        → {formatearMoneda(calcularMontoDestino(t), monedaDestinoTransferencia(t))}
                        {" · TC "}{formatearNumero(t.tipoCambioReferencia ?? 0)}
                      </span>
                    ) : null}
                  </TableCell>
                  {conAcciones ? (
                    <TableCell className="whitespace-nowrap text-right">
                      {puedeEditarTransferencias ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar transferencia ${t.referencia}`}
                          onClick={() => setTransferenciaEnEdicion(t)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                      ) : null}
                      {esAdministrador ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Eliminar transferencia ${t.referencia}`}
                        onClick={() => {
                          eliminarTransferencia(t.id);
                          toast.success("Transferencia eliminada");
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                      ) : null}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
              {movimientos.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={conAcciones ? 7 : 6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No hay transferencias registradas.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </section>

      <DialogoSaldos
        banco={enEdicion}
        alCerrar={() => setEnEdicion(null)}
        alGuardar={(id, cambios) => {
          actualizarBanco(id, cambios);
          setEnEdicion(null);
          toast.success("Saldos actualizados y registrados en la bitácora");
        }}
      />

      <DialogoTransferencia
        abierto={nuevaTransferencia}
        bancos={filtrarPorCompania(bancos, "todas").filter((b) => b.activo)}
        alCerrar={() => setNuevaTransferencia(false)}
        tipoCambioActual={tipoCambio}
        alGuardar={(t) => {
          agregarTransferencia(t);
          setNuevaTransferencia(false);
          toast.success("Transferencia registrada y anotada en la bitácora");
        }}
      />
      {transferenciaEnEdicion ? (
        <DialogoTransferencia
          key={transferenciaEnEdicion.id}
          abierto
          transferencia={transferenciaEnEdicion}
          bancos={filtrarPorCompania(bancos, "todas").filter(
            (b) =>
              b.activo ||
              b.id === transferenciaEnEdicion.cuentaOrigenId ||
              b.id === transferenciaEnEdicion.cuentaDestinoId,
          )}
          alCerrar={() => setTransferenciaEnEdicion(null)}
          tipoCambioActual={tipoCambio}
          alGuardar={(t) => {
            actualizarTransferencia(transferenciaEnEdicion.id, t);
            setTransferenciaEnEdicion(null);
            toast.success("Transferencia actualizada y anotada en la bitácora");
          }}
        />
      ) : null}
    </div>
  );
}

function DialogoSaldos({
  banco,
  alCerrar,
  alGuardar,
}: {
  banco: Banco | null;
  alCerrar: () => void;
  alGuardar: (id: string, cambios: Partial<Banco>) => void;
}) {
  const [usd, setUsd] = useState("");
  const [crc, setCrc] = useState("");
  const [cargado, setCargado] = useState<string | null>(null);

  if (banco && cargado !== banco.id) {
    setCargado(banco.id);
    setUsd(String(banco.saldoInicialUSD));
    setCrc(String(banco.saldoInicialCRC));
  }

  const guardar = () => {
    if (!banco) return;
    const nuevoUsd = Number(usd);
    const nuevoCrc = Number(crc);
    if (!Number.isFinite(nuevoUsd) || !Number.isFinite(nuevoCrc)) {
      toast.error("Digite montos numéricos válidos.");
      return;
    }
    alGuardar(banco.id, { saldoInicialUSD: nuevoUsd, saldoInicialCRC: nuevoCrc });
  };

  return (
    <Dialog
      open={banco !== null}
      onOpenChange={(abierto) => {
        if (!abierto) {
          setCargado(null);
          alCerrar();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar saldos iniciales</DialogTitle>
          <DialogDescription>
            {banco?.nombre}. El cambio queda registrado en la bitácora con su usuario.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="b-usd">Saldo inicial USD</Label>
            <Input
              id="b-usd"
              type="number"
              step="0.01"
              value={usd}
              onChange={(e) => setUsd(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="b-crc">Saldo inicial CRC</Label>
            <Input
              id="b-crc"
              type="number"
              step="0.01"
              value={crc}
              onChange={(e) => setCrc(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={alCerrar}>
            Cancelar
          </Button>
          <Button onClick={guardar}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Registro de una transferencia de fondos entre dos cuentas bancarias. */
function DialogoTransferencia({
  abierto,
  bancos,
  alCerrar,
  alGuardar,
  transferencia,
  tipoCambioActual,
}: {
  transferencia?: Transferencia;
  abierto: boolean;
  bancos: Banco[];
  tipoCambioActual: number;
  alCerrar: () => void;
  alGuardar: (t: Omit<Transferencia, "id">) => void;
}) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [fecha, setFecha] = useState(transferencia?.fecha.slice(0, 10) ?? hoy);
  const [referencia, setReferencia] = useState(transferencia?.referencia ?? "");
  const [origen, setOrigen] = useState(transferencia?.cuentaOrigenId ?? "");
  const [destino, setDestino] = useState(transferencia?.cuentaDestinoId ?? "");
  const [moneda, setMoneda] = useState<Moneda>(transferencia?.moneda ?? "USD");
  const [monedaDestino, setMonedaDestino] = useState<Moneda>(
    transferencia ? monedaDestinoTransferencia(transferencia) : "USD",
  );
  const [monto, setMonto] = useState(transferencia ? String(transferencia.monto) : "");
  const [tipoCambio, setTipoCambio] = useState(
    transferencia?.tipoCambioReferencia != null ? String(transferencia.tipoCambioReferencia) : "",
  );
  const [comentarios, setComentarios] = useState(transferencia?.comentarios ?? "");
  const conversion = moneda !== monedaDestino;
  const tipoCambioNumerico = Number(tipoCambio);
  const montoDestino = calcularMontoDestino({
    moneda,
    monedaDestino,
    monto: Number(monto) || 0,
    tipoCambioReferencia: tipoCambioNumerico > 0 ? tipoCambioNumerico : null,
  });

  const sugerirTipoCambio = (nuevaOrigen: Moneda, nuevoDestino: Moneda) => {
    if (nuevaOrigen !== nuevoDestino && !tipoCambio && tipoCambioActual > 0) {
      setTipoCambio(String(tipoCambioActual));
    }
  };

  const limpiar = () => {
    setFecha(hoy);
    setReferencia("");
    setOrigen("");
    setDestino("");
    setMoneda("USD");
    setMonedaDestino("USD");
    setMonto("");
    setTipoCambio("");
    setComentarios("");
  };

  const guardar = () => {
    const bancoOrigen = bancos.find((b) => b.id === origen);
    const bancoDestino = bancos.find((b) => b.id === destino);
    const valor = Number(monto);
    if (!fecha) {
      toast.error("Indique la fecha de la transferencia.");
      return;
    }
    if (!referencia.trim()) {
      toast.error("Indique la referencia de la transferencia.");
      return;
    }
    if (!bancoOrigen || !bancoDestino) {
      toast.error("Seleccione la cuenta de origen y la de destino.");
      return;
    }
    const errorConversion = validarConversionTransferencia({
      cuentaOrigenId: bancoOrigen.id,
      cuentaDestinoId: bancoDestino.id,
      moneda,
      monedaDestino,
      tipoCambioReferencia: tipoCambioNumerico > 0 ? tipoCambioNumerico : null,
    });
    if (errorConversion) {
      toast.error(errorConversion);
      return;
    }
    if (!Number.isFinite(valor) || valor <= 0) {
      toast.error("Digite un monto mayor que cero.");
      return;
    }

    alGuardar({
      fecha,
      referencia: referencia.trim(),
      companiaOrigenId: bancoOrigen.companiaId,
      cuentaOrigenId: bancoOrigen.id,
      companiaDestinoId: bancoDestino.companiaId,
      cuentaDestinoId: bancoDestino.id,
      moneda,
      monedaDestino,
      monto: valor,
      tipoCambioReferencia: conversion ? tipoCambioNumerico : null,
      comentarios: comentarios.trim() ? comentarios.trim() : null,
    });
    limpiar();
  };

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => {
        if (!v) {
          limpiar();
          alCerrar();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{transferencia ? "Editar transferencia" : "Transferencia entre bancos"}</DialogTitle>
          <DialogDescription>
            El monto se rebaja de la cuenta de origen y se abona en la de destino. Para convertir
            entre dólares y colones puede usar la misma cuenta e indicar el tipo de cambio.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="t-fecha">Fecha</Label>
              <Input
                id="t-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-ref">Referencia</Label>
              <Input
                id="t-ref"
                value={referencia}
                placeholder="TRF-00123"
                onChange={(e) => setReferencia(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="t-origen">Cuenta de origen</Label>
              <Select value={origen} onValueChange={setOrigen}>
                <SelectTrigger id="t-origen">
                  <SelectValue placeholder="Seleccione" />
                </SelectTrigger>
                <SelectContent>
                  {bancos.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-destino">Cuenta de destino</Label>
              <Select value={destino} onValueChange={setDestino}>
                <SelectTrigger id="t-destino">
                  <SelectValue placeholder="Seleccione" />
                </SelectTrigger>
                <SelectContent>
                  {bancos
                    .filter((b) => b.id !== origen || conversion)
                    .map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.nombre}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="t-moneda">Moneda de origen</Label>
              <Select
                value={moneda}
                onValueChange={(v) => {
                  const nueva = v as Moneda;
                  setMoneda(nueva);
                  sugerirTipoCambio(nueva, monedaDestino);
                }}
              >
                <SelectTrigger id="t-moneda">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="CRC">CRC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-moneda-destino">Moneda de destino</Label>
              <Select
                value={monedaDestino}
                onValueChange={(v) => {
                  const nueva = v as Moneda;
                  setMonedaDestino(nueva);
                  sugerirTipoCambio(moneda, nueva);
                }}
              >
                <SelectTrigger id="t-moneda-destino">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="CRC">CRC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="t-monto">Monto de origen</Label>
              <Input
                id="t-monto"
                type="number"
                step="0.01"
                min="0"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </div>
          </div>
          {conversion ? (
            <div className="grid gap-4 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="t-tipo-cambio">Tipo de cambio de referencia</Label>
                <Input
                  id="t-tipo-cambio"
                  type="number"
                  step="0.000001"
                  min="0"
                  value={tipoCambio}
                  onChange={(e) => setTipoCambio(e.target.value)}
                  placeholder="Colones por USD"
                />
                <p className="text-xs text-muted-foreground">Colones por un dólar (CRC/USD).</p>
              </div>
              <div className="grid content-center gap-1 text-sm">
                <span className="text-muted-foreground">Monto que se abonará</span>
                <strong className="font-mono text-lg tabular-nums" aria-live="polite">
                  {formatearMoneda(montoDestino, monedaDestino)}
                </strong>
              </div>
            </div>
          ) : null}
          <div className="grid gap-1.5">
            <Label htmlFor="t-coment">Comentarios</Label>
            <Textarea
              id="t-coment"
              rows={3}
              maxLength={300}
              value={comentarios}
              onChange={(e) => setComentarios(e.target.value)}
              placeholder="Motivo del traslado de fondos (opcional)"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              limpiar();
              alCerrar();
            }}
          >
            Cancelar
          </Button>
          <Button onClick={guardar}>Registrar transferencia</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
