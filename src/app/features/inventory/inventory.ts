import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ProductoService,
  Producto,
  ProductoRequest
} from '../../core/services/producto';
import { CategoriaService, Categoria } from '../../core/services/categoria';
import {
  UnidadMedidaService,
  UnidadMedida
} from '../../core/services/unidad-medida';
import { Inventario } from '../../core/services/inventario';

export interface ProductoFila {
  id: number;
  codigoDisplay: string;
  nombre: string;
  categoriaNombre: string;
  idCategoria?: number;
  idUnidad?: number;
  ud: string;
  precioCompra: number;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  estado: 'En Stock' | 'Poco Stock' | 'Agotado';
}

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './inventory.html',
  styleUrl: './inventory.css'
})
export class Inventory implements OnInit {
  private productoService = inject(ProductoService);
  private categoriaService = inject(CategoriaService);
  private unidadMedidaService = inject(UnidadMedidaService);
  private inventarioService = inject(Inventario);
  private cdr = inject(ChangeDetectorRef);

  productos: ProductoFila[] = [];
  categorias: Categoria[] = [];
  unidadesMedida: UnidadMedida[] = [];

  // Filtros
  searchTerm = '';
  selectedCategoria = '';
  selectedEstado = '';

  // Estados de carga y mensajes
  loading = true;
  saving = false;
  deleting = false;
  savingStock = false;
  errorMessage = '';
  successMessage = '';

  // Modal Crear / Editar
  showFormModal = false;
  isEditing = false;
  editingId: number | null = null;
  formError = '';

  formData = {
    codigo: '',
    nombre: '',
    idCategoria: '' as string | number,
    idUnidad: '' as string | number,
    precioCompra: 0,
    precioVenta: 0,
    stock: 0,
    stockMinimo: 5
  };

  // Modal Advertencia / Eliminar
  showDeleteModal = false;
  productoAEliminar: ProductoFila | null = null;
  deleteError = '';

  // Modal Agregar Stock (Entrada)
  showStockModal = false;
  productoStockTarget: ProductoFila | null = null;
  stockError = '';

  stockForm = {
    cantidad: 1,
    motivo: 'Reposición de inventario'
  };

  get isAdmin(): boolean {
    const rolDirecto = localStorage.getItem('rol');
    if (rolDirecto) {
      return rolDirecto.trim().toUpperCase() === 'ADMIN';
    }
    try {
      const userRaw = localStorage.getItem('user') || localStorage.getItem('usuario');
      if (userRaw) {
        const parsed = JSON.parse(userRaw);
        return String(parsed?.rol || '').trim().toUpperCase() === 'ADMIN';
      }
    } catch {
      return false;
    }
    return false;
  }

  ngOnInit(): void {
    this.cargarCategorias();
    this.cargarUnidades();
    this.cargarProductos();
  }

  cargarCategorias(): void {
    this.categoriaService.listar().subscribe({
      next: (cats) => {
        this.categorias = cats || [];
        this.cdr.detectChanges();
      },
      error: () => {
        // Si no responde /categorias, se intentará extraer desde productos al cargar
      }
    });
  }

  cargarUnidades(): void {
    this.unidadMedidaService.listar().subscribe({
      next: (unidades) => {
        this.unidadesMedida = unidades || [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.unidadesMedida = [
          { idUnidad: 1, abreviatura: 'ud', nombre: 'Unidad' },
          { idUnidad: 2, abreviatura: 'kg', nombre: 'Kilogramo' },
          { idUnidad: 3, abreviatura: 'lt', nombre: 'Litro' },
          { idUnidad: 4, abreviatura: 'pq', nombre: 'Paquete' }
        ];
        this.cdr.detectChanges();
      }
    });
  }

  getUnidadAbreviatura(idUnidad: string | number): string {
    if (!idUnidad) return 'ud';
    const encontrada = this.unidadesMedida.find(
      (u) => Number(u.idUnidad ?? u.id) === Number(idUnidad)
    );
    return encontrada?.abreviatura || 'ud';
  }

  cargarProductos(): void {
    this.loading = true;
    this.errorMessage = '';

    this.productoService.listar().subscribe({
      next: (data) => {
        const lista = data || [];
        this.productos = lista.map((p) => this.mapearProducto(p));

        if (this.categorias.length === 0) {
          const nombresUnicos = Array.from(
            new Set(this.productos.map((item) => item.categoriaNombre).filter(Boolean))
          );
          this.categorias = nombresUnicos.map((nombre, idx) => ({
            id: idx + 1,
            nombre
          }));
        }

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err.status === 403
            ? 'No tienes permisos para consultar el inventario con tu rol actual.'
            : err.error?.mensaje ||
              err.error?.message ||
              'No se pudo cargar la lista de productos desde el servidor.';
        this.cdr.detectChanges();
      }
    });
  }

  private mapearProducto(p: Producto): ProductoFila {
    const id = p.id ?? p.idProducto ?? 0;
    const codigoDisplay = p.codigo?.trim()
      ? p.codigo.trim()
      : `PD-${String(id).padStart(2, '0')}`;

    let categoriaNombre = p.categoriaNombre || '';
    let idCategoria = p.idCategoria;

    if (typeof p.categoria === 'string') {
      categoriaNombre = p.categoria;
    } else if (p.categoria && typeof p.categoria === 'object') {
      categoriaNombre = p.categoria.nombre || categoriaNombre;
      idCategoria = p.categoria.id ?? p.categoria.idCategoria ?? idCategoria;
    }

    if (!categoriaNombre) {
      categoriaNombre = 'General';
    }

    let ud = p.unidad || p.ud || 'ud';
    let idUnidad = p.idUnidad;

    if (typeof p.unidadMedida === 'string') {
      ud = p.unidadMedida;
    } else if (p.unidadMedida && typeof p.unidadMedida === 'object') {
      ud = p.unidadMedida.abreviatura || ud;
      idUnidad = p.unidadMedida.idUnidad ?? p.unidadMedida.id ?? idUnidad;
    }

    const stock = Number(p.stock ?? 0);
    const stockMinimo = Number(p.stockMinimo ?? 5);

    let estado: 'En Stock' | 'Poco Stock' | 'Agotado' = 'En Stock';
    const estadoRaw = (p.estado || '').toLowerCase();

    if (estadoRaw.includes('agot') || stock <= 0) {
      estado = 'Agotado';
    } else if (estadoRaw.includes('poco') || estadoRaw.includes('bajo') || stock <= stockMinimo) {
      estado = 'Poco Stock';
    } else {
      estado = 'En Stock';
    }

    return {
      id,
      codigoDisplay,
      nombre: p.nombre,
      categoriaNombre,
      idCategoria,
      idUnidad,
      ud,
      precioCompra: Number(p.precioCompra ?? 0),
      precioVenta: Number(p.precioVenta ?? 0),
      stock,
      stockMinimo,
      estado
    };
  }

  get productosFiltrados(): ProductoFila[] {
    return this.productos.filter((prod) => {
      const matchTexto =
        !this.searchTerm.trim() ||
        prod.nombre.toLowerCase().includes(this.searchTerm.toLowerCase().trim()) ||
        prod.codigoDisplay.toLowerCase().includes(this.searchTerm.toLowerCase().trim());

      const matchCategoria =
        !this.selectedCategoria ||
        prod.categoriaNombre.toLowerCase() === this.selectedCategoria.toLowerCase();

      const matchEstado =
        !this.selectedEstado ||
        prod.estado.toLowerCase() === this.selectedEstado.toLowerCase();

      return matchTexto && matchCategoria && matchEstado;
    });
  }

  limpiarFiltros(): void {
    this.searchTerm = '';
    this.selectedCategoria = '';
    this.selectedEstado = '';
  }

  // --- Modal Crear / Editar ---
  abrirModalCrear(): void {
    this.isEditing = false;
    this.editingId = null;
    this.formError = '';
    const defaultCat = this.categorias[0]?.id ?? this.categorias[0]?.idCategoria ?? '';
    const defaultUni =
      this.unidadesMedida[0]?.idUnidad ?? this.unidadesMedida[0]?.id ?? '';

    this.formData = {
      codigo: '',
      nombre: '',
      idCategoria: defaultCat,
      idUnidad: defaultUni,
      precioCompra: 0,
      precioVenta: 0,
      stock: 0,
      stockMinimo: 5
    };
    this.showFormModal = true;
  }

  abrirModalEditar(prod: ProductoFila): void {
    this.isEditing = true;
    this.editingId = prod.id;
    this.formError = '';

    const catEncontrada = this.categorias.find(
      (c) =>
        (c.id ?? c.idCategoria) === prod.idCategoria ||
        c.nombre.toLowerCase() === prod.categoriaNombre.toLowerCase()
    );

    const uniEncontrada = this.unidadesMedida.find(
      (u) =>
        (u.idUnidad ?? u.id) === prod.idUnidad ||
        u.abreviatura.toLowerCase() === prod.ud.toLowerCase()
    );

    this.formData = {
      codigo: prod.codigoDisplay,
      nombre: prod.nombre,
      idCategoria: catEncontrada
        ? (catEncontrada.id ?? catEncontrada.idCategoria ?? '')
        : (prod.idCategoria ?? ''),
      idUnidad: uniEncontrada
        ? (uniEncontrada.idUnidad ?? uniEncontrada.id ?? '')
        : (prod.idUnidad ?? ''),
      precioCompra: prod.precioCompra,
      precioVenta: prod.precioVenta,
      stock: prod.stock,
      stockMinimo: prod.stockMinimo
    };
    this.showFormModal = true;
  }

  cerrarModalForm(): void {
    if (this.saving) return;
    this.showFormModal = false;
    this.formError = '';
  }

  guardarProducto(): void {
    this.formError = '';

    const precioCompra = Number(this.formData.precioCompra);
    const precioVenta = Number(this.formData.precioVenta);
    const stock = Number(this.formData.stock);
    const stockMinimo = Number(this.formData.stockMinimo ?? 5);

    if (!this.formData.nombre.trim()) {
      this.formError = 'El nombre del producto es obligatorio.';
      return;
    }
    if (
      Number.isNaN(precioCompra) ||
      Number.isNaN(precioVenta) ||
      precioCompra < 0 ||
      precioVenta <= 0
    ) {
      this.formError = 'Ingresa precios válidos y un precio de venta mayor a cero.';
      return;
    }
    if (precioVenta <= precioCompra) {
      this.formError = 'El precio de venta debe ser mayor al precio de compra.';
      return;
    }
    if (!this.isEditing && (Number.isNaN(stock) || stock < 0)) {
      this.formError = 'El stock inicial no puede ser negativo.';
      return;
    }

    const idCatNum = this.formData.idCategoria ? Number(this.formData.idCategoria) : undefined;
    if (!idCatNum || Number.isNaN(idCatNum)) {
      this.formError = 'Debes seleccionar una categoría válida.';
      return;
    }

    const idUniNum = this.formData.idUnidad ? Number(this.formData.idUnidad) : undefined;
    if (!idUniNum || Number.isNaN(idUniNum)) {
      this.formError = 'Debes seleccionar una unidad de medida válida.';
      return;
    }

    const payload: ProductoRequest = {
      ...(this.isEditing && this.formData.codigo.trim()
        ? { codigo: this.formData.codigo.trim() }
        : {}),
      nombre: this.formData.nombre.trim(),
      idCategoria: idCatNum,
      idUnidad: idUniNum,
      precioCompra,
      precioVenta,
      ...(!this.isEditing ? { stock } : {}),
      stockMinimo
    };

    this.saving = true;

    const request$ =
      this.isEditing && this.editingId !== null
        ? this.productoService.actualizar(this.editingId, payload)
        : this.productoService.crear(payload);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.showFormModal = false;
        this.successMessage = this.isEditing
          ? 'Producto actualizado correctamente.'
          : 'Producto registrado correctamente.';
        this.cdr.detectChanges();
        this.cargarProductos();
        setTimeout(() => {
          this.successMessage = '';
          this.cdr.detectChanges();
        }, 3500);
      },
      error: (err) => {
        this.saving = false;
        if (err.status === 403) {
          this.formError =
            'No tienes permisos para guardar productos: tu rol actual (VENDEDOR) no está autorizado. Esta acción requiere rol ADMIN.';
        } else {
          this.formError =
            err.error?.mensaje ||
            err.error?.message ||
            'No se pudo guardar el producto. Verifica los datos.';
        }
        this.cdr.detectChanges();
      }
    });
  }

  // --- Modal Agregar Stock ---
  abrirModalStock(prod: ProductoFila): void {
    this.productoStockTarget = prod;
    this.stockError = '';
    this.stockForm = {
      cantidad: 1,
      motivo: 'Reposición de inventario'
    };
    this.showStockModal = true;
  }

  cerrarModalStock(): void {
    if (this.savingStock) return;
    this.showStockModal = false;
    this.productoStockTarget = null;
    this.stockError = '';
  }

  confirmarEntradaStock(): void {
    if (!this.productoStockTarget) return;
    this.stockError = '';

    const cantidadNum = Number(this.stockForm.cantidad);
    if (Number.isNaN(cantidadNum) || cantidadNum <= 0) {
      this.stockError = 'Ingresa una cantidad mayor a cero.';
      return;
    }

    this.savingStock = true;
    const prod = this.productoStockTarget;

    this.inventarioService
      .registrarEntrada({
        idProducto: prod.id,
        cantidad: cantidadNum,
        motivo: this.stockForm.motivo.trim() || 'Reposición de inventario'
      })
      .subscribe({
        next: () => {
          this.savingStock = false;
          this.showStockModal = false;
          this.productoStockTarget = null;
          this.successMessage = `Se agregaron ${cantidadNum} ${prod.ud} a "${prod.nombre}".`;
          this.cdr.detectChanges();
          this.cargarProductos();
          setTimeout(() => {
            this.successMessage = '';
            this.cdr.detectChanges();
          }, 3500);
        },
        error: (err) => {
          this.savingStock = false;
          if (err.status === 403) {
            this.stockError =
              'No tienes permisos para agregar stock: tu rol actual (VENDEDOR) no está autorizado. Esta acción requiere rol ADMIN.';
          } else {
            this.stockError =
              err.error?.mensaje ||
              err.error?.message ||
              'No se pudo registrar la entrada de stock.';
          }
          this.cdr.detectChanges();
        }
      });
  }

  // --- Modal Advertencia y Eliminación ---
  abrirModalEliminar(prod: ProductoFila): void {
    this.productoAEliminar = prod;
    this.deleteError = '';
    this.showDeleteModal = true;
  }

  cerrarModalEliminar(): void {
    if (this.deleting) return;
    this.showDeleteModal = false;
    this.productoAEliminar = null;
    this.deleteError = '';
  }

  confirmarEliminar(): void {
    if (!this.productoAEliminar) return;

    this.deleting = true;
    this.deleteError = '';
    const id = this.productoAEliminar.id;
    const nombreProd = this.productoAEliminar.nombre;

    this.productoService.eliminar(id).subscribe({
      next: () => {
        this.deleting = false;
        this.showDeleteModal = false;
        this.productoAEliminar = null;
        this.successMessage = `Producto "${nombreProd}" eliminado del inventario.`;
        this.cdr.detectChanges();
        this.cargarProductos();
        setTimeout(() => {
          this.successMessage = '';
          this.cdr.detectChanges();
        }, 3500);
      },
      error: (err) => {
        this.deleting = false;
        if (err.status === 403) {
          this.deleteError =
            'No tienes permisos para eliminar productos: tu rol actual (VENDEDOR) no está autorizado. Esta acción requiere rol ADMIN.';
        } else {
          this.deleteError =
            err.error?.mensaje ||
            err.error?.message ||
            'No se pudo eliminar el producto. Es posible que tenga ventas o movimientos asociados.';
        }
        this.cdr.detectChanges();
      }
    });
  }
}