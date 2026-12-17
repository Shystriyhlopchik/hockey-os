import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Public, type AuthRequest } from '../security';
import { MAX_IMAGE_BYTES, mediaBody, type ImageUpload } from '../media/media.service';
import { CommunityService } from './community.service';

const upload = FileInterceptor('image', {
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 1, fieldSize: 16384 },
});

@Controller()
export class CommunityController {
  constructor(private readonly service: CommunityService) {}

  @Post('workspace/officials')
  create(@Req() r: AuthRequest, @Body() body: any) {
    return this.service.createOfficial(r.actor, body);
  }
  @Patch('workspace/officials/:id')
  update(@Req() r: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.updateOfficial(r.actor, id, body);
  }
  @Patch('workspace/matches/:id/broadcast')
  broadcast(@Req() r: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.broadcast(r.actor, id, body);
  }
  @Public()
  @Get('gallery')
  gallery(@Query('kind') kind: string, @Query('page') page = '1') {
    return this.service.gallery(kind, Number(page));
  }
  @Post('workspace/gallery')
  @UseInterceptors(upload)
  add(@Req() r: AuthRequest, @Body() body: any, @UploadedFile() file?: ImageUpload) {
    return this.service.saveItem(r.actor, mediaBody(body), file);
  }
  @Patch('workspace/gallery/:id')
  @UseInterceptors(upload)
  edit(
    @Req() r: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @UploadedFile() file?: ImageUpload,
  ) {
    return this.service.saveItem(r.actor, mediaBody(body), file, id);
  }
  @Delete('workspace/gallery/:id')
  remove(@Req() r: AuthRequest, @Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.service.removeItem(r.actor, id, body?.updatedAt);
  }
}
