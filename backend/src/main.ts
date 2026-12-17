import {NewsBlocks1797512400000} from './migrations/news-blocks';
import {CommunityFeatures1797508800000} from './migrations/community-features';
import {CommunityService} from './community/community.service';
import {CommunityController} from './community/community.controller';
import {TeamPhoto1796472000000} from './migrations/team-photo';
import {RegistrationHistory1796212800000} from './migrations/registration-history';
import {MediaService,mediaDirectory} from './media/media.service';
import {ScheduleConfirmation1795636800000} from './migrations/schedule-confirmation';
import {PlayerTeamMedia1795550400000} from './migrations/player-team-media';
import 'reflect-metadata';
import {Module,Catch,ExceptionFilter,ArgumentsHost,HttpException} from '@nestjs/common';
import {NestFactory,APP_GUARD} from '@nestjs/core';
import {TypeOrmModule} from '@nestjs/typeorm';
import {ConfigModule} from '@nestjs/config';
import {JwtModule} from '@nestjs/jwt';
import {DataSource} from 'typeorm';
import {json,static as staticFiles} from 'express';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {ENTITIES} from './entities';
import {Initial1794139200000} from './migrations/initial';
import {PlayerIdentity1794614400000} from './migrations/player-identity';
import {AppService} from './app.service';
import {AppController} from './app.controller';
import {SessionGuard} from './security';
import {seed} from './seed';
import {NewsEditorial1795176000000} from './migrations/news-editorial';
import {NewsService,newsUploadsDirectory} from './news/news.service';
import {NewsController} from './news/news.controller';
@Catch() class Errors implements ExceptionFilter {
  catch(e:any,host:ArgumentsHost){const res=host.switchToHttp().getResponse();const status=e instanceof HttpException?e.getStatus():e.code==='23505'?409:e.code==='23503'||e.code==='23514'?400:500;
    if(status===500)console.error(e);
    res.status(status).json({statusCode:status,message:e instanceof HttpException?e.message:status===409?'Такая запись уже существует':status===400?'Данные не прошли проверку':'Внутренняя ошибка сервера'});
  }
}
@Module({imports:[ConfigModule.forRoot({isGlobal:true,envFilePath:[resolve(process.cwd(),'.env'),resolve(process.cwd(),'../.env')]}),
  TypeOrmModule.forRootAsync({useFactory:()=>({type:'postgres' as const,url:process.env.DATABASE_URL,entities:ENTITIES,migrations:[Initial1794139200000,PlayerIdentity1794614400000,NewsEditorial1795176000000,PlayerTeamMedia1795550400000,ScheduleConfirmation1795636800000,RegistrationHistory1796212800000,TeamPhoto1796472000000,CommunityFeatures1797508800000,NewsBlocks1797512400000],migrationsRun:true,synchronize:false,retryAttempts:3,retryDelay:1000})}),
  JwtModule.registerAsync({useFactory:()=>{if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw new Error('JWT_SECRET должен содержать минимум 32 символа');return {secret:process.env.JWT_SECRET,signOptions:{expiresIn:'8h'}};}})],
  controllers:[AppController,NewsController,CommunityController],providers:[AppService,CommunityService,NewsService,MediaService,{provide:APP_GUARD,useClass:SessionGuard}]}) class AppModule {}
async function bootstrap(){
  const app=await NestFactory.create(AppModule,{bodyParser:false});app.setGlobalPrefix('api');app.use(json({limit:'1mb'}));
  app.getHttpAdapter().getInstance().disable('x-powered-by');app.use((req:any,res:any,next:any)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('Cache-Control','no-store');next();});app.useGlobalFilters(new Errors());
  app.enableShutdownHooks();await seed(app.get(DataSource));
  app.getHttpAdapter().getInstance().use('/uploads/news',staticFiles(newsUploadsDirectory(),{fallthrough:false,index:false,immutable:true,maxAge:'1y',setHeaders:res=>res.setHeader('Cache-Control','public, max-age=31536000, immutable')}),(error:any,req:any,res:any,next:any)=>{if(error.status===404)return res.status(404).json({statusCode:404,message:'Обложка не найдена'});next(error);});
  for(const kind of ['players','teams','team-photos','gallery'] as const)app.getHttpAdapter().getInstance().use('/uploads/'+kind,staticFiles(mediaDirectory(kind),{fallthrough:false,index:false,immutable:true,maxAge:'1y',setHeaders:res=>res.setHeader('Cache-Control','public, max-age=31536000, immutable')}),(error:any,req:any,res:any,next:any)=>{if(error.status===404)return res.status(404).json({statusCode:404,message:'Изображение не найдено'});next(error);});
  const frontend=resolve(__dirname,'../../frontend/dist/hockey/browser');
  if(existsSync(resolve(frontend,'index.html'))){const server=app.getHttpAdapter().getInstance();server.use(staticFiles(frontend));server.get('/{*path}',(req:any,res:any,next:any)=>{if(req.path==='/api'||req.path.startsWith('/api/'))return next();res.sendFile(resolve(frontend,'index.html'));});}
  await app.listen(Number(process.env.PORT||4100),process.env.HOST||'127.0.0.1');console.log(`Hockey OS: http://localhost:${process.env.PORT||4100}`);
}
bootstrap().catch(e=>{console.error('Не удалось запустить Hockey OS:',e.message);process.exit(1);});
