import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { TestTableRow } from './interfaces/test-data.interface';

@Injectable()
export class TestDataService {
  private readonly logger = new Logger(TestDataService.name);
  constructor(private readonly supabaseService: SupabaseService) {}

  /**
   * Reads as the calling user, so RLS policies on `test_table` evaluate against their id.
   *
   * The token is passed in from the controller via `@CurrentUser()` rather than read from
   * anywhere ambient — identity travels explicitly from the guard that verified it.
   */
  async getTestData(accessToken: string) {
    this.logger.log('Fetching test data from Supabase...');

    const supabase = this.supabaseService.getClientForUser(accessToken);

    const { data, error } = await supabase.from('test_table').select('*');

    if (error) {
      this.logger.error(`Error fetching test data: ${error.message}`);
      throw new Error(`Failed to fetch test data: ${error.message}`);
    }

    // TypeScript now knows data is non-null after the error check
    return (data as TestTableRow[]) ?? [];
  }
}
