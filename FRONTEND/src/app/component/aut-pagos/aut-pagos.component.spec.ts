import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AutPagosComponent } from './aut-pagos.component';

describe('AutPagosComponent', () => {
  let component: AutPagosComponent;
  let fixture: ComponentFixture<AutPagosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutPagosComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AutPagosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
