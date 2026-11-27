import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { jsPDF } from 'jspdf';
import { Reporte, VentaReporte } from '../../core/services/reporte';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reports.html',
  styleUrl: './reports.css',
})
export class Reports implements OnInit {
  private reporteService = inject(Reporte);
  private cdr = inject(ChangeDetectorRef);

  desde = this.obtenerFechaLocalHoy();
  hasta = this.obtenerFechaLocalHoy();

  ventas: VentaReporte[] = [];
  ventaSeleccionada: VentaReporte | null = null;

  loading = false;
  downloadingPdf = false;
  errorMessage = '';

  ngOnInit(): void {
    this.buscarVentas();
  }

  private obtenerFechaLocalHoy(): string {
    const ahora = new Date();
    const offsetMs = ahora.getTimezoneOffset() * 60000;
    return new Date(ahora.getTime() - offsetMs).toISOString().split('T')[0];
  }

  get totalPeriodo(): number {
    return this.ventas.reduce((acc, v) => acc + Number(v.total ?? 0), 0);
  }

  buscarVentas(): void {
    this.errorMessage = '';
    this.ventaSeleccionada = null;

    if (!this.desde || !this.hasta) {
      this.errorMessage = 'Selecciona ambas fechas (desde y hasta).';
      return;
    }

    if (this.hasta < this.desde) {
      this.errorMessage = 'La fecha fin debe ser igual o posterior a la fecha inicio.';
      return;
    }

    this.loading = true;

    this.reporteService.listarVentasPorRango(this.desde, this.hasta).subscribe({
      next: (data) => {
        this.ventas = data || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudieron obtener las ventas para el rango seleccionado.';
        this.cdr.detectChanges();
      },
    });
  }

  descargarPdf(): void {
    this.errorMessage = '';

    if (!this.desde || !this.hasta) {
      this.errorMessage = 'Selecciona ambas fechas antes de descargar el PDF.';
      return;
    }

    if (this.hasta < this.desde) {
      this.errorMessage = 'La fecha fin debe ser igual o posterior a la fecha inicio.';
      return;
    }

    this.downloadingPdf = true;

    try {
      const doc = new jsPDF({
        unit: 'mm',
        format: 'a4',
      });

      const margenX = 14;
      const anchoUtil = 182;
      const limiteY = 280;
      let y = 16;

      const asegurarEspacio = (altoNecesario: number) => {
        if (y + altoNecesario > limiteY) {
          doc.addPage('a4', 'portrait');
          y = 16;
        }
      };

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('REPORTE DE VENTAS - MINIMARKET NILDA', margenX, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Período: ${this.desde} al ${this.hasta}`, margenX, y);
      y += 9;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text('Fecha', margenX, y);
      doc.text('Comprobante', 52, y);
      doc.text('Cliente', 90, y);
      doc.text('Total', margenX + anchoUtil, y, { align: 'right' });
      y += 2;
      doc.line(margenX, y, margenX + anchoUtil, y);
      y += 5;

      doc.setFont('helvetica', 'normal');
      let sumaVentas = 0;

      if (this.ventas.length === 0) {
        asegurarEspacio(8);
        doc.text('No se registraron ventas en el rango seleccionado.', margenX, y);
        y += 7;
      } else {
        for (const v of this.ventas) {
          asegurarEspacio(7);
          const fechaStr = v.fecha ? v.fecha.replace('T', ' ').substring(0, 16) : '-';
          const totalNum = Number(v.total ?? 0);
          sumaVentas += totalNum;

          doc.text(fechaStr, margenX, y);
          doc.text(v.nroComprobante || '-', 52, y);
          doc.text(doc.splitTextToSize(v.cliente || 'Público general', 75)[0], 90, y);
          doc.text(`S/. ${totalNum.toFixed(2)}`, margenX + anchoUtil, y, { align: 'right' });
          y += 6;
        }
      }

      asegurarEspacio(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`TOTAL DEL PERÍODO: S/. ${sumaVentas.toFixed(2)}`, margenX + anchoUtil, y, {
        align: 'right',
      });

      doc.save(`reporte-ventas-${this.desde}-a-${this.hasta}.pdf`);
    } finally {
      this.downloadingPdf = false;
      this.cdr.detectChanges();
    }
  }

  verDetalle(venta: VentaReporte): void {
    this.ventaSeleccionada = venta;
  }

  cerrarDetalle(): void {
    this.ventaSeleccionada = null;
  }

 descargarComprobante(venta: VentaReporte): void {
  const nro = venta.nroComprobante || `VENTA-${venta.idVenta ?? venta.id ?? ''}`;
  const fecha = venta.fecha ? venta.fecha.replace('T', ' ').substring(0, 19) : '-';
  const cliente = venta.cliente || 'Público general';
  const detalles = venta.detalles || [];
  const total = Number(venta.total ?? 0);

  const anchoPagina = 80;
  const margenX = 4;
  const bordeDerecho = anchoPagina - margenX;
  const altoInicial = Math.max(115, 78 + detalles.length * 10);

  const doc = new jsPDF({
    unit: 'mm',
    format: [anchoPagina, altoInicial],
  });

  const limiteY = altoInicial - 6;
  let y = 8;

  const asegurarEspacio = (necesario: number) => {
    if (y + necesario > limiteY) {
      doc.addPage([anchoPagina, altoInicial], 'portrait');
      y = 8;
    }
  };

  const dibujarLinea = () => {
    asegurarEspacio(4);
    doc.setDrawColor(160);
    doc.setLineWidth(0.2);
    doc.line(margenX, y, bordeDerecho, y);
    y += 3.5;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MINIMARKET NILDA', anchoPagina / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('COMPROBANTE DE VENTA', anchoPagina / 2, y, { align: 'center' });
  y += 5;

  doc.text(`Comprobante: ${nro}`, margenX, y);
  y += 3.8;
  doc.text(`Fecha: ${fecha}`, margenX, y);
  y += 3.8;

  const lineasCliente = doc.splitTextToSize(`Cliente: ${cliente}`, anchoPagina - margenX * 2);
  asegurarEspacio(lineasCliente.length * 3.8 + 2);
  doc.text(lineasCliente, margenX, y);
  y += lineasCliente.length * 3.8 + 1.5;

  dibujarLinea();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('Producto', margenX, y);
  doc.text('Cant.', 45, y, { align: 'right' });
  doc.text('P.Unit', 59, y, { align: 'right' });
  doc.text('Subt.', bordeDerecho, y, { align: 'right' });
  y += 2;
  dibujarLinea();

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);

  for (const det of detalles) {
    const nombreProd = det.producto?.nombre || 'Producto';
    const cant = Number(det.cantidad ?? 0);
    const pUnit = Number(det.precioUnitario ?? 0);
    const subt = Number(det.subtotal ?? cant * pUnit);

    const lineasNombre = doc.splitTextToSize(nombreProd, 34);
    const altoFila = Math.max(lineasNombre.length * 3.6, 4) + 2;
    asegurarEspacio(altoFila);

    doc.text(lineasNombre, margenX, y);
    doc.text(String(cant), 45, y, { align: 'right' });
    doc.text(pUnit.toFixed(2), 59, y, { align: 'right' });
    doc.text(subt.toFixed(2), bordeDerecho, y, { align: 'right' });

    y += altoFila;
  }

  dibujarLinea();

  asegurarEspacio(10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL A PAGAR:', margenX, y);
  doc.text(`S/. ${total.toFixed(2)}`, bordeDerecho, y, { align: 'right' });
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Gracias por su compra', anchoPagina / 2, y, { align: 'center' });

  doc.save(`comprobante-${nro}.pdf`);
}

  private guardarArchivoBlob(blob: Blob, nombreArchivo: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombreArchivo;
    link.click();
    window.URL.revokeObjectURL(url);
  }
}