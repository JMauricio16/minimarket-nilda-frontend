import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const expectedRoles: string[] = route.data?.['roles'] || [];
  const userRole = authService.getRol();

  if (userRole && expectedRoles.includes(userRole)) {
    return true;
  }
  router.navigate(['/dashboard']);
  return false;
};