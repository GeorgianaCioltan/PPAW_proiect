import { TurneuActualizat } from '../../../shared/messages/turneu-actualizat.event';
import { IAuditService, IConsumer } from '../../../interfaces/events.interface';

interface TurneuAuditConsumerDependencies {
  auditService: IAuditService;
}

/**
 * Consumator cu responsabilitate unică (Exercițiul 1):
 * scrie o intrare în jurnalul de audit la modificarea unui turneu.
 */
export class TurneuAuditConsumer implements IConsumer<TurneuActualizat> {
  public readonly ExecutionPriority = 2;
  private readonly auditService: IAuditService;

  constructor(depsOrAudit: TurneuAuditConsumerDependencies | IAuditService) {
    this.auditService =
      (depsOrAudit as TurneuAuditConsumerDependencies)?.auditService ??
      (depsOrAudit as IAuditService);
  }

  public handleEvent(eventMessage: TurneuActualizat): void {
    this.auditService.log(`Turneul ${eventMessage.TurneuId} a fost modificat`);
  }
}
