import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HasPermissionDirective } from '../../services/has-permission.directive';
import { PermissionService } from '../../services/permission.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [RouterModule, HasPermissionDirective, CommonModule],
  templateUrl: './menu.component.html',
  styleUrl: './menu.component.css'
})
export class MenuComponent {
  constructor(public permService: PermissionService) {}
}
