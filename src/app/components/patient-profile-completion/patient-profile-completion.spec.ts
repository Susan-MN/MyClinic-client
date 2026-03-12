import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PatientProfileCompletion } from './patient-profile-completion';

describe('PatientProfileCompletion', () => {
  let component: PatientProfileCompletion;
  let fixture: ComponentFixture<PatientProfileCompletion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatientProfileCompletion]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PatientProfileCompletion);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
