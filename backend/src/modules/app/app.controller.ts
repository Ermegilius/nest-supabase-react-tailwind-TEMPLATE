import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Public } from '../../common/decorators/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // The one deliberately unauthenticated route — a liveness probe has to answer before
  // anyone has a token. Every @Public() should be as easy to justify as this one.
  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
