import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { RoutePaths } from '../../../constants/routes';

@Component({
  selector: 'app-payment-cancel',
  standalone: true,
  imports: [CommonModule, MatCardModule, MatButtonModule, RouterLink],
  templateUrl: './payment-cancel.html',
  styleUrl: './payment-cancel.scss',
})
export class PaymentCancel {
  readonly dashboardLink = `/${RoutePaths.UserDashboard}`;
}