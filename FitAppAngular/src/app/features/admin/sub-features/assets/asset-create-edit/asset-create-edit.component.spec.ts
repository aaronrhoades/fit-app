import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssetCreateEditComponent } from './asset-create-edit.component';
import { ActivatedRoute, Router } from '@angular/router';
import { AssetService } from '@shared/services/asset.service';
import { of } from 'rxjs';

describe('AssetCreateEditComponent', () => {
  let component: AssetCreateEditComponent;
  let fixture: ComponentFixture<AssetCreateEditComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssetCreateEditComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of({ get: () => null }),
            snapshot: { paramMap: { get: () => null } },
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: AssetService,
          useValue: { getAsset: vi.fn().mockReturnValue(of(null)) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AssetCreateEditComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
