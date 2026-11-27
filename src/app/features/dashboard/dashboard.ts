import {
  Component,
  ElementRef,
  OnInit,
  OnDestroy,
  ViewChild,
  ChangeDetectorRef,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import {
  DashboardService,
  ProductoStockCritico,
  VentaDiaria
} from '../../core/services/dashboard';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('ventasCanvas') ventasCanvas?: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;

  ventasHoy = 0;
  totalProductos = 0;
  cantidadStockCritico = 0;
  productosCriticos: ProductoStockCritico[] = [];
  ventasSemana: VentaDiaria[] = [];

  loading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.cargarResumen();
  }

  cargarResumen(): void {
    this.loading = true;
    this.errorMessage = '';

    this.dashboardService.getResumen().subscribe({
      next: (data) => {
        this.ventasHoy = Number(data.ventasHoy ?? data.totalVentasHoy ?? data.totalVentas ?? 0);
        this.totalProductos = Number(data.totalProductos ?? data.cantidadProductos ?? 0);

        const listaCriticos = Array.isArray(data.productosCriticos)
          ? data.productosCriticos
          : Array.isArray(data.productosStockCritico)
            ? data.productosStockCritico
            : Array.isArray(data.stockCritico)
              ? data.stockCritico
              : [];

        this.productosCriticos = listaCriticos;

        const conteoCritico =
          typeof data.stockCritico === 'number'
            ? data.stockCritico
            : (data.productosStockBajo ?? data.cantidadStockCritico ?? listaCriticos.length);

        this.cantidadStockCritico = Number(conteoCritico ?? 0);

        const serieSemana = data.ventasSemana ?? data.ventasUltimosDias ?? [];
        this.ventasSemana = Array.isArray(serieSemana) ? serieSemana : [];

        this.loading = false;
        this.cdr.detectChanges();

        setTimeout(() => this.renderChart(), 0);
      },
      error: (err) => {
        this.loading = false;
        if (err.status === 403) {
          this.errorMessage = 'No tienes permisos para acceder al dashboard.';
        } else if (err.status === 0) {
          this.errorMessage = 'No se pudo conectar con el servidor backend.';
        } else {
          this.errorMessage =
            err.error?.mensaje ||
            err.error?.message ||
            'Error al cargar el resumen del dashboard.';
        }
        this.cdr.detectChanges();
      }
    });
  }

  private renderChart(): void {
    if (!this.ventasCanvas?.nativeElement) return;

    if (this.chart) {
      this.chart.destroy();
    }

    const labels = this.ventasSemana.map((item) => item.dia ?? item.fecha ?? '');
    const valores = this.ventasSemana.map((item) => Number(item.total ?? item.monto ?? 0));

    this.chart = new Chart(this.ventasCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Ventas (S/)',
            data: valores,
            backgroundColor: '#0d6efd',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true
          }
        }
      }
    });
  }

  ngOnDestroy(): void {
    if (this.chart) {
      this.chart.destroy();
    }
  }
}