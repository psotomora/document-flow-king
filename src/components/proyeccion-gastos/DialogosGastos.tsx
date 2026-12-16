import { useEffect, useRef, useState, type DragEvent } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Compania, Moneda } from "@/data/tipos";
import { formatearMoneda } from "@/lib/formato";
import { leerPlantillaGastos, type PlantillaGastos } from "@/lib/plantilla-gastos";
import {
  etiquetaMes,
  periodosDeAjuste,
  redondear,
  validarMontoGasto,
  validarNombreRubro,
  MAX_NOMBRE_RUBRO,
  type RubroGasto,
} from "@/lib/proyeccion-gastos";

function SelectorMoneda({ id, valor, onCambio }: { id: string; valor: Moneda; onCambio: (m: Moneda) => void }) {
  return (
    <Select value={valor} onValueChange={(v) => onCambio(v === "CRC" ? "CRC" : "USD")}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="USD">Dólares (USD)</SelectItem>
        <SelectItem value="CRC">Colones (CRC)</SelectItem>
      </SelectContent>
    </Select>
  );
}

function SelectorCompania({
  id,
  companias,
  valor,
  onCambio,
}: {
  id: string;
  companias: Compania[];
  valor: string;
  onCambio: (id: string) => void;
}) {
  return (
    <Select value={valor} onValueChange={onCambio}>
      <SelectTrigger id={id}>
        <SelectValue placeholder="Seleccione la compañía" />
      </SelectTrigger>
      <SelectContent>
        {companias.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.nombre}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Ajuste de un monto: pregunta si aplica solo al mes o también a los siguientes. */
export function DialogoMontoGasto({
  celda,
  meses,
  onCerrar,
  onGuardar,
}: {
  celda: { rubro: RubroGasto; periodo: string } | null;
  meses: string[];
  onCerrar: () => void;
  onGuardar: (rubro: RubroGasto, periodos: string[], monto: number) => Promise<boolean>;
}) {
  const [monto, setMonto] = useState("");
  const [alcance, setAlcance] = useState<"mes" | "siguientes">("mes");
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!celda) return;
    setMonto(String(celda.rubro.montos[celda.periodo] ?? 0));
    setAlcance("mes");
  }, [celda]);
  if (!celda) return null;
  const { rubro, periodo } = celda;
  const ultimo = meses[meses.length - 1] ?? periodo;
  const haySiguientes = periodo < ultimo;

  const guardar = async () => {
    const valor = redondear(Number(monto));
    const error = monto.trim() === "" ? "Indique un monto válido." : validarMontoGasto(valor);
    if (error) {
      toast.error(error);
      return;
    }
    setGuardando(true);
    const periodos = periodosDeAjuste(periodo, haySiguientes ? alcance : "mes", meses);
    const listo = await onGuardar(rubro, periodos, valor);
    setGuardando(false);
    if (!listo) return;
    toast.success(
      periodos.length > 1
        ? `Monto aplicado de ${etiquetaMes(periodo)} a ${etiquetaMes(ultimo)} (${periodos.length} meses).`
        : `Monto de ${etiquetaMes(periodo)} actualizado.`,
    );
    onCerrar();
  };

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ajustar monto</DialogTitle>
          <DialogDescription>
            {rubro.nombre} · {etiquetaMes(periodo)}. Monto actual:{" "}
            {formatearMoneda(rubro.montos[periodo] ?? 0, rubro.moneda)}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="monto-gasto">Nuevo monto ({rubro.moneda})</Label>
            <Input
              id="monto-gasto"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={monto}
              autoFocus
              onChange={(e) => setMonto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void guardar();
              }}
            />
          </div>
          {haySiguientes ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">¿A qué meses aplica?</p>
              <RadioGroup value={alcance} onValueChange={(v) => setAlcance(v === "siguientes" ? "siguientes" : "mes")}>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="mes" id="alcance-mes" />
                  <Label htmlFor="alcance-mes" className="font-normal">
                    Solo {etiquetaMes(periodo)}
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="siguientes" id="alcance-siguientes" />
                  <Label htmlFor="alcance-siguientes" className="font-normal">
                    {etiquetaMes(periodo)} y los meses siguientes, hasta {etiquetaMes(ultimo)}
                  </Label>
                </div>
              </RadioGroup>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Alta o edición de un rubro. `rubro` nulo = rubro nuevo. */
export function DialogoRubroGasto({
  abierto,
  rubro,
  companias,
  companiaInicial,
  onCerrar,
  onGuardar,
}: {
  abierto: boolean;
  rubro: RubroGasto | null;
  companias: Compania[];
  companiaInicial: string;
  onCerrar: () => void;
  onGuardar: (datos: { companiaId: string; nombre: string; moneda: Moneda }) => Promise<boolean>;
}) {
  const [nombre, setNombre] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("USD");
  const [companiaId, setCompaniaId] = useState(companiaInicial);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setNombre(rubro?.nombre ?? "");
    setMoneda(rubro?.moneda ?? "USD");
    setCompaniaId(rubro?.companiaId ?? companiaInicial);
  }, [abierto, rubro, companiaInicial]);

  const guardar = async () => {
    const error = validarNombreRubro(nombre) ?? (companiaId ? null : "Seleccione la compañía.");
    if (error) {
      toast.error(error);
      return;
    }
    setGuardando(true);
    const listo = await onGuardar({ companiaId, nombre: nombre.trim(), moneda });
    setGuardando(false);
    if (!listo) return;
    toast.success(rubro ? "Rubro actualizado" : "Rubro agregado");
    onCerrar();
  };

  return (
    <Dialog open={abierto} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{rubro ? "Editar rubro" : "Agregar rubro"}</DialogTitle>
          <DialogDescription>
            {rubro
              ? "Cambiar la moneda no convierte los montos ya registrados."
              : "El rubro se crea sin montos; luego ajuste cada mes desde la tabla."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!rubro && companias.length > 1 ? (
            <div className="space-y-1.5">
              <Label htmlFor="rubro-compania">Compañía</Label>
              <SelectorCompania id="rubro-compania" companias={companias} valor={companiaId} onCambio={setCompaniaId} />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="rubro-nombre">Nombre del rubro</Label>
            <Input
              id="rubro-nombre"
              value={nombre}
              maxLength={MAX_NOMBRE_RUBRO}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rubro-moneda">Moneda de los montos</Label>
            <SelectorMoneda id="rubro-moneda" valor={moneda} onCambio={setMoneda} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={() => void guardar()} disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Carga de la plantilla de Excel: se lee en el navegador y se revisa antes de guardar. */
export function DialogoPlantillaGastos({
  abierto,
  companias,
  companiaInicial,
  onCerrar,
  onCargar,
}: {
  abierto: boolean;
  companias: Compania[];
  companiaInicial: string;
  onCerrar: () => void;
  onCargar: (
    companiaId: string,
    moneda: Moneda,
    plantilla: PlantillaGastos,
  ) => Promise<{ creados: number; actualizados: number } | null>;
}) {
  const [archivo, setArchivo] = useState("");
  const [plantilla, setPlantilla] = useState<PlantillaGastos | null>(null);
  const [moneda, setMoneda] = useState<Moneda>("USD");
  const [companiaId, setCompaniaId] = useState(companiaInicial);
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setArchivo("");
    setPlantilla(null);
    setMoneda("USD");
    setCompaniaId(companiaInicial);
  }, [abierto, companiaInicial]);

  const entradaArchivo = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);

  const leer = async (seleccionado: File | undefined) => {
    if (!seleccionado) return;
    setArchivo(seleccionado.name);
    try {
      const XLSX = await import("xlsx");
      const libro = XLSX.read(await seleccionado.arrayBuffer(), { type: "array" });
      const nombreHoja = libro.SheetNames.find((n) => n.trim().toLowerCase() === "gastos") ?? libro.SheetNames[0];
      const hoja = nombreHoja ? libro.Sheets[nombreHoja] : undefined;
      if (!hoja) throw new Error("El archivo no contiene hojas.");
      setPlantilla(leerPlantillaGastos(XLSX.utils.sheet_to_json<unknown[]>(hoja, { header: 1, raw: true, defval: null })));
    } catch (error) {
      setPlantilla(null);
      toast.error(error instanceof Error ? error.message : "No se pudo leer el archivo.");
    }
  };

  const cargar = async () => {
    if (!plantilla?.rubros.length) return;
    if (!companiaId) {
      toast.error("Seleccione la compañía.");
      return;
    }
    setCargando(true);
    const resultado = await onCargar(companiaId, moneda, plantilla);
    setCargando(false);
    if (!resultado) return;
    toast.success(`Plantilla cargada: ${resultado.creados} rubros nuevos y ${resultado.actualizados} actualizados.`);
    onCerrar();
  };

  const primero = plantilla?.meses[0];
  const ultimo = plantilla?.meses[plantilla.meses.length - 1];

  return (
    <Dialog open={abierto} onOpenChange={(a) => !a && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Subir plantilla de gastos</DialogTitle>
          <DialogDescription>
            Archivo de Excel con el concepto en la primera columna y un mes por columna. Se usa la hoja «Gastos» si
            existe. Los rubros con el mismo nombre se actualizan en los meses del archivo; los demás se conservan.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="plantilla-archivo">Archivo de Excel</Label>
            <input
              ref={entradaArchivo}
              id="plantilla-archivo"
              type="file"
              accept=".xlsx,.xls"
              className="sr-only"
              onChange={(e) => {
                void leer(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => entradaArchivo.current?.click()}
              onDragOver={(e: DragEvent<HTMLButtonElement>) => {
                e.preventDefault();
                setArrastrando(true);
              }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={(e: DragEvent<HTMLButtonElement>) => {
                e.preventDefault();
                setArrastrando(false);
                void leer(e.dataTransfer.files[0]);
              }}
              className={`flex w-full items-center gap-3 rounded-md border-2 border-dashed p-4 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                arrastrando ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                {archivo ? <FileSpreadsheet className="size-5" /> : <Upload className="size-5" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {archivo || "Seleccionar archivo de Excel"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {archivo ? "Haga clic para elegir otro archivo" : "Haga clic aquí o arrastre el archivo (.xlsx o .xls)"}
                </span>
              </span>
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {companias.length > 1 ? (
              <div className="space-y-1.5">
                <Label htmlFor="plantilla-compania">Compañía</Label>
                <SelectorCompania
                  id="plantilla-compania"
                  companias={companias}
                  valor={companiaId}
                  onCambio={setCompaniaId}
                />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="plantilla-moneda">Moneda de los montos del archivo</Label>
              <SelectorMoneda id="plantilla-moneda" valor={moneda} onCambio={setMoneda} />
            </div>
          </div>
          {plantilla ? (
            <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-sm" role="status">
              {plantilla.rubros.length ? (
                <p>
                  <span className="font-medium">{archivo}</span>: {plantilla.rubros.length} rubros,{" "}
                  {plantilla.meses.length} meses
                  {primero && ultimo ? ` (${etiquetaMes(primero)} a ${etiquetaMes(ultimo)})` : ""}.
                </p>
              ) : (
                <p className="text-destructive">No se encontraron rubros con montos en el archivo.</p>
              )}
              {plantilla.avisos.length ? (
                <ul className="max-h-32 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs text-muted-foreground">
                  {plantilla.avisos.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>
            Cancelar
          </Button>
          <Button onClick={() => void cargar()} disabled={cargando || !plantilla?.rubros.length}>
            {cargando ? "Cargando…" : "Cargar plantilla"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
