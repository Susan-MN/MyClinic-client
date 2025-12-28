import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorProfileCompletion } from './doctor-profile-completion';

describe('DoctorProfileCompletion', () => {
  let component: DoctorProfileCompletion;
  let fixture: ComponentFixture<DoctorProfileCompletion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DoctorProfileCompletion]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DoctorProfileCompletion);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
