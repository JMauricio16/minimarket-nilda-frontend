import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductoService, Producto } from '../../core/services/producto';
import { Venta, VentaResponse } from '../../core/services/venta';
import { jsPDF } from 'jspdf';

interface ProductoVentaItem {
  id: number;
  codigo: string;
  nombre: string;
  precioVenta: number;
  stock: number;
  ud: string;
}

interface ItemCarrito {
  producto: ProductoVentaItem;
  cantidad: number;
  subtotal: number;
}

export interface VoucherItem {
  codigo: string;
  nombre: string;
  ud: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface VoucherData {
  nroComprobante: string;
  fecha: string;
  cliente: string;
  total: number;
  items: VoucherItem[];
}

@Component({
  selector: 'app-sales',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sales.html',
  styleUrl: './sales.css',
})
export class Sales implements OnInit {
  private productoService = inject(ProductoService);
  private ventaService = inject(Venta);
  private cdr = inject(ChangeDetectorRef);
  mostrarConfirmacionVenta = false;
  productos: ProductoVentaItem[] = [];
  carrito: ItemCarrito[] = [];

  searchTerm = '';
  cliente = '';

  loading = true;
  submitting = false;
  errorMessage = '';
  successMessage = '';
  ultimaVenta: VentaResponse | null = null;

  // Estado del voucher en pantalla
  mostrarVoucher = false;
  voucherActual: VoucherData | null = null;

  ngOnInit(): void {
    this.cargarProductos();
  }

  private extraerUnidad(p: Producto): string {
    if (typeof p.unidadMedida === 'object' && p.unidadMedida !== null) {
      return p.unidadMedida.abreviatura || p.unidad || p.ud || 'ud';
    }
    return p.unidadMedida || p.unidad || p.ud || 'ud';
  }

  cargarProductos(): void {
    this.loading = true;
    this.errorMessage = '';

    this.productoService.listar().subscribe({
      next: (data) => {
        const lista = data || [];
        this.productos = lista
          .filter((p) => p.activo !== false)
          .map((p) => ({
            id: p.id ?? p.idProducto ?? 0,
            codigo: p.codigo?.trim() || `PD-${String(p.id ?? p.idProducto ?? 0).padStart(2, '0')}`,
            nombre: p.nombre,
            precioVenta: Number(p.precioVenta ?? 0),
            stock: Number(p.stock ?? 0),
            ud: this.extraerUnidad(p),
          }));

        this.sincronizarCarritoConStock();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudieron cargar los productos para la venta.';
        this.cdr.detectChanges();
      },
    });
  }

  private sincronizarCarritoConStock(): void {
    this.carrito = this.carrito
      .map((item) => {
        const actualizado = this.productos.find((p) => p.id === item.producto.id);
        if (!actualizado || actualizado.stock <= 0) {
          return null;
        }
        const cantidadAjustada = Math.min(item.cantidad, actualizado.stock);
        return {
          producto: actualizado,
          cantidad: cantidadAjustada,
          subtotal: Number((actualizado.precioVenta * cantidadAjustada).toFixed(2)),
        };
      })
      .filter((x): x is ItemCarrito => x !== null);
  }

  get productosFiltrados(): ProductoVentaItem[] {
    const termino = this.searchTerm.trim().toLowerCase();
    if (!termino) return this.productos;

    return this.productos.filter(
      (p) =>
        p.nombre.toLowerCase().includes(termino) ||
        p.codigo.toLowerCase().includes(termino)
    );
  }

  get totalPagar(): number {
    return this.carrito.reduce((acc, item) => acc + item.subtotal, 0);
  }

  agregarAlCarrito(prod: ProductoVentaItem): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (prod.stock <= 0) {
      this.errorMessage = `"${prod.nombre}" no tiene stock disponible.`;
      return;
    }

    const existente = this.carrito.find((i) => i.producto.id === prod.id);
    if (existente) {
      if (existente.cantidad >= prod.stock) {
        this.errorMessage = `Stock máximo alcanzado para "${prod.nombre}" (${prod.stock} ${prod.ud}).`;
        return;
      }
      existente.cantidad += 1;
      existente.subtotal = Number((existente.cantidad * prod.precioVenta).toFixed(2));
    } else {
      this.carrito.push({
        producto: prod,
        cantidad: 1,
        subtotal: Number(prod.precioVenta.toFixed(2)),
      });
    }
  }

  actualizarCantidad(item: ItemCarrito, nuevaCantidad: number): void {
    this.errorMessage = '';
    const cant = Number(nuevaCantidad);

    if (Number.isNaN(cant) || cant <= 0) {
      this.quitarDelCarrito(item.producto.id);
      return;
    }

    if (cant > item.producto.stock) {
      item.cantidad = item.producto.stock;
      this.errorMessage = `Solo hay ${item.producto.stock} ${item.producto.ud} disponibles de "${item.producto.nombre}".`;
    } else {
      item.cantidad = cant;
    }

    item.subtotal = Number((item.cantidad * item.producto.precioVenta).toFixed(2));
  }

  quitarDelCarrito(idProducto: number): void {
    this.carrito = this.carrito.filter((i) => i.producto.id !== idProducto);
  }

  limpiarCarrito(): void {
    this.carrito = [];
    this.cliente = '';
    this.errorMessage = '';
  }

  confirmarVenta(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.ultimaVenta = null;

    if (this.carrito.length === 0) {
      this.errorMessage = 'Agrega al menos un producto al carrito antes de confirmar la venta.';
      return;
    }

    const clienteNombre = this.cliente.trim() || 'Público general';
    const itemsSnapshot: VoucherItem[] = this.carrito.map((item) => ({
      codigo: item.producto.codigo,
      nombre: item.producto.nombre,
      ud: item.producto.ud,
      cantidad: item.cantidad,
      precioUnitario: Number(item.producto.precioVenta),
      subtotal: Number(item.subtotal),
    }));
    const totalCalculado = Number(this.totalPagar.toFixed(2));

    const payload = {
      cliente: clienteNombre,
      items: this.carrito.map((item) => ({
        idProducto: item.producto.id,
        cantidad: item.cantidad,
      })),
    };

    this.submitting = true;

    this.ventaService.registrarVenta(payload).subscribe({
      next: (resp) => {
        this.submitting = false;
        this.ultimaVenta = resp;
        const nro =
          resp.nroComprobante ||
          `V-${String(resp.idVenta ?? resp.id ?? Date.now()).slice(-6)}`;

        this.voucherActual = {
          nroComprobante: nro,
          fecha: resp.fecha || new Date().toLocaleString('es-PE'),
          cliente: resp.cliente || clienteNombre,
          total: Number(resp.total ?? totalCalculado),
          items: itemsSnapshot,
        };
        this.mostrarVoucher = true;

        this.successMessage = `Venta registrada (${nro}) por S/.${Number(this.voucherActual.total).toFixed(2)}.`;
        this.carrito = [];
        this.cliente = '';
        this.cargarProductos();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.submitting = false;
        this.errorMessage =
          err.error?.mensaje ||
          err.error?.message ||
          'No se pudo registrar la venta. Revisa el stock disponible.';
        this.cdr.detectChanges();
      },
    });
  }

  abrirVoucher(): void {
    if (this.voucherActual) {
      this.mostrarVoucher = true;
    }
  }

  cerrarVoucher(): void {
    this.mostrarVoucher = false;
  }

  imprimirVoucher(): void {
    window.print();
  }

descargarVoucherPdf(): void {
  if (!this.voucherActual) return;

  const v = this.voucherActual;
  const anchoPagina = 80;
  const margenX = 4;
  const anchoUtil = anchoPagina - margenX * 2; // 72mm
  const bordeDerecho = anchoPagina - margenX; // 76mm

  // Estimamos alto inicial y permitimos salto de página si se llena
  const altoInicial = Math.max(115, 78 + v.items.length * 12);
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

  const dibujarLineaDivisoria = () => {
    asegurarEspacio(4);
    doc.setDrawColor(160);
    doc.setLineWidth(0.2);
    doc.line(margenX, y, bordeDerecho, y);
    y += 3.5;
  };

  // Encabezado
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MINIMARKET NILDA', anchoPagina / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('VOUCHER DE VENTA', anchoPagina / 2, y, { align: 'center' });
  y += 5;

  doc.text(`Comprobante: ${v.nroComprobante}`, margenX, y);
  y += 3.8;

  const fechaFormateada = v.fecha.replace('T', ' ').split('.')[0];
  doc.text(`Fecha: ${fechaFormateada}`, margenX, y);
  y += 3.8;

  const clienteLineas = doc.splitTextToSize(`Cliente: ${v.cliente}`, anchoUtil);
  asegurarEspacio(clienteLineas.length * 3.8 + 2);
  doc.text(clienteLineas, margenX, y);
  y += clienteLineas.length * 3.8 + 1.5;

  dibujarLineaDivisoria();

  // Cabecera de columnas (bien alineada dentro de 72mm útiles: 4mm a 76mm)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.text('Producto', margenX, y);
  doc.text('Cant.', 45, y, { align: 'right' });
  doc.text('P.Unit', 59, y, { align: 'right' });
  doc.text('Subt.', bordeDerecho, y, { align: 'right' });
  y += 2;
  dibujarLineaDivisoria();

  // Detalle de productos
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);

  for (const item of v.items) {
    // Producto en su propia línea o bloque de hasta 38mm para no chocar con Cant.
    const lineasNombre = doc.splitTextToSize(item.nombre, 34);
    const altoFila = Math.max(lineasNombre.length * 3.6, 4) + 2;
    asegurarEspacio(altoFila);

    doc.text(lineasNombre, margenX, y);
    doc.text(`${item.cantidad} ${item.ud}`, 45, y, { align: 'right' });
    doc.text(item.precioUnitario.toFixed(2), 59, y, { align: 'right' });
    doc.text(item.subtotal.toFixed(2), bordeDerecho, y, { align: 'right' });

    y += altoFila;
  }

  dibujarLineaDivisoria();

  // Total
  asegurarEspacio(10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL A PAGAR:', margenX, y);
  doc.text(`S/. ${v.total.toFixed(2)}`, bordeDerecho, y, { align: 'right' });
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Gracias por su compra', anchoPagina / 2, y, { align: 'center' });

  doc.save(`voucher-${v.nroComprobante}.pdf`);
}
  solicitarConfirmacionVenta(): void {
  this.errorMessage = '';
  this.successMessage = '';

  if (this.carrito.length === 0) {
    this.errorMessage = 'Agrega al menos un producto al carrito antes de confirmar la venta.';
    return;
  }

  this.mostrarConfirmacionVenta = true;
}

cancelarConfirmacionVenta(): void {
  if (this.submitting) return;
  this.mostrarConfirmacionVenta = false;
}

ejecutarConfirmarVenta(): void {
  this.mostrarConfirmacionVenta = false;
  this.errorMessage = '';
  this.successMessage = '';
  this.ultimaVenta = null;

  if (this.carrito.length === 0) {
    this.errorMessage = 'Agrega al menos un producto al carrito antes de confirmar la venta.';
    return;
  }

  const clienteNombre = this.cliente.trim() || 'Público general';
  const itemsSnapshot: VoucherItem[] = this.carrito.map((item) => ({
    codigo: item.producto.codigo,
    nombre: item.producto.nombre,
    ud: item.producto.ud,
    cantidad: item.cantidad,
    precioUnitario: Number(item.producto.precioVenta),
    subtotal: Number(item.subtotal),
  }));
  const totalCalculado = Number(this.totalPagar.toFixed(2));

  const payload = {
    cliente: clienteNombre,
    items: this.carrito.map((item) => ({
      idProducto: item.producto.id,
      cantidad: item.cantidad,
    })),
  };

  this.submitting = true;

  this.ventaService.registrarVenta(payload).subscribe({
    next: (resp) => {
      this.submitting = false;
      this.ultimaVenta = resp;
      const nro =
        resp.nroComprobante ||
        `V-${String(resp.idVenta ?? resp.id ?? Date.now()).slice(-6)}`;

      this.voucherActual = {
        nroComprobante: nro,
        fecha: resp.fecha || new Date().toLocaleString('es-PE'),
        cliente: resp.cliente || clienteNombre,
        total: Number(resp.total ?? totalCalculado),
        items: itemsSnapshot,
      };
      this.mostrarVoucher = true;

      this.successMessage = `Venta registrada (${nro}) por S/.${Number(this.voucherActual.total).toFixed(2)}.`;
      this.carrito = [];
      this.cliente = '';
      this.cargarProductos();
      this.cdr.detectChanges();
    },
    error: (err) => {
      this.submitting = false;
      this.errorMessage =
        err.error?.mensaje ||
        err.error?.message ||
        'No se pudo registrar la venta. Revisa el stock disponible.';
      this.cdr.detectChanges();
    },
  });
}
}