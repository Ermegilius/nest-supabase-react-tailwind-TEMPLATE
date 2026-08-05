import { Controller, Get, Logger } from '@nestjs/common';
import { TestDataService } from './test-data.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/types/authenticated-user';

// No @Public() here, so the global SupabaseAuthGuard applies: an unauthenticated request
// never reaches this handler.
@Controller('test-data')
export class TestDataController {
  private readonly logger = new Logger(TestDataController.name);

  constructor(private readonly testDataService: TestDataService) {}

  @Get()
  async getTestData(@CurrentUser() user: AuthenticatedUser) {
    this.logger.log(`GET /api/test-data for user ${user.id}`);
    return this.testDataService.getTestData(user.accessToken);
  }
}
