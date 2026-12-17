import {Entity,PrimaryGeneratedColumn,Column,CreateDateColumn,UpdateDateColumn,Index} from 'typeorm';
import type {Role,Position,Qualification,Rules,Protocol,Result} from './domain';
export class Base { @PrimaryGeneratedColumn() id:number; @CreateDateColumn({type:'timestamptz'}) createdAt:Date; @UpdateDateColumn({type:'timestamptz'}) updatedAt:Date; }
@Entity('communities') export class Community extends Base {
  @Column({default:'https://vk.ru/chhl_ru'}) vkUrl:string;
  @Column({default:'https://max.ru/join/Xe8SxaQDGl9PQ28R4kfGDpwxu_EPeH87g1r4kJUFo9w'}) maxUrl:string;
  @Column({unique:true,default:true}) singleton:boolean;
  @Column() name:string; @Column() shortName:string; @Column() city:string;
  @Column({type:'text',default:''}) description:string; @Column({default:''}) email:string;
}
@Entity('seasons') export class Season extends Base { @Column() name:string; @Column({type:'date'}) startsOn:string; @Column({type:'date'}) endsOn:string; }
@Entity('users') export class User extends Base {
  @Column({unique:true}) username:string; @Column() displayName:string;
  @Column({select:false}) passwordHash:string; @Column({type:'varchar'}) role:Role;
  @Column({default:true}) active:boolean;
}
@Entity('assignments') @Index(['userId','tournamentId'],{unique:true}) export class Assignment extends Base {
  @Column() userId:number; @Column() tournamentId:number;
}
@Entity('teams') export class Team extends Base {
  @Column({type:'varchar',nullable:true}) photoUrl:string|null;
  @Column({type:'varchar',nullable:true}) logoUrl:string|null;
  @Column() name:string; @Column() city:string; @Column() abbreviation:string;
  @Column({default:'#17475b'}) color:string; @Column({type:'text',default:''}) description:string;
}
@Entity('players') export class Player extends Base {
  @Column({type:'varchar',nullable:true}) photoUrl:string|null;
  @Column() firstName:string; @Column() lastName:string; @Column({default:''}) middleName:string;
  @Column({type:'date'}) birthDate:string; @Column({type:'varchar'}) position:Position;
  @Column({type:'varchar'}) qualification:Qualification;
  @Column({default:false}) insured:boolean; @Column({default:false}) medicallyCleared:boolean;
}
@Entity('tournaments') export class Tournament extends Base {
  @Column() seasonId:number; @Column() name:string; @Column({unique:true}) slug:string;
  @Column({default:'18+'}) division:string; @Column({default:'draft'}) status:string;
  @Column({type:'jsonb'}) rules:Rules; @Column({type:'jsonb',default:()=>"'[]'"}) teamIds:number[];
  @Column({type:'text',default:''}) description:string;
  @Column({type:'jsonb',nullable:true}) qualificationSnapshot:any|null;
  @Column({type:'int',default:1}) version:number;
}
@Entity('registrations') export class Registration extends Base {
  @Column() tournamentId:number; @Column() teamId:number; @Column() playerId:number;
  @Column() number:number; @Column({default:''}) captain:string;
  @Column({default:true}) active:boolean; @Column({default:0}) transfers:number;
  @Column({default:1}) version:number; @Column({type:'timestamptz',nullable:true}) withdrawnAt:Date|null;
}
@Entity('series') export class Series extends Base {
  @Column() tournamentId:number; @Column() round:string; @Column() position:number;
  @Column({type:'int',nullable:true}) team1Id:number|null; @Column({type:'int',nullable:true}) team2Id:number|null;
  @Column() winsRequired:number; @Column({default:0}) wins1:number; @Column({default:0}) wins2:number;
  @Column({type:'int',nullable:true}) winnerId:number|null; @Column({default:'pending'}) status:string;
  @Column({type:'int',nullable:true}) nextSeriesId:number|null; @Column({type:'int',nullable:true}) nextSlot:number|null;
}
@Entity('matches') export class Match extends Base {
  @Column() tournamentId:number; @Column({type:'int',nullable:true}) homeTeamId:number|null; @Column({type:'int',nullable:true}) awayTeamId:number|null;
  @Column({default:''}) broadcastUrl:string;
  @Column({default:'regular'}) stage:string; @Column({default:1}) round:number;
  @Column({default:false}) scheduleConfirmed:boolean; @Column({default:0}) scheduleVersion:number;
  @Column({type:'timestamptz',nullable:true}) scheduleChangedAt:Date|null;
  @Column({type:'timestamptz',nullable:true}) startsAt:Date|null; @Column({default:90}) slotMinutes:number;
  @Column({default:'Новое Поколение'}) venue:string; @Column({default:'scheduled'}) status:string;
  @Column({type:'int',nullable:true}) homeScore:number|null; @Column({type:'int',nullable:true}) awayScore:number|null;
  @Column({type:'varchar',nullable:true}) resolution:string|null;
  @Column({type:'jsonb',nullable:true}) periodScores:Result['periodScores']|null;
  @Column({type:'int',nullable:true}) winnerId:number|null; @Column({type:'int',nullable:true}) seriesId:number|null;
  @Column({default:1}) gameNumber:number; @Column({default:0}) protocolVersion:number;
  @Column({type:'jsonb',nullable:true,select:false}) draft:Protocol|null;
  @Column({default:0}) draftVersion:number; @Column({type:'timestamptz',nullable:true}) publishedAt:Date|null;
}
@Entity('protocol_revisions') @Index(['matchId','version'],{unique:true}) export class Revision extends Base {
  @Column() matchId:number; @Column() version:number; @Column() actorId:number;
  @Column({type:'jsonb'}) protocol:Protocol; @Column({type:'jsonb'}) result:Result;
  @Column({type:'jsonb'}) identities:Record<string,{name:string;birthDate:string;position:Position}>;
  @Column({type:'text',default:''}) reason:string;
}
@Entity('audit') export class Audit extends Base {
  @Column({type:'int',nullable:true}) actorId:number|null; @Column({type:'int',nullable:true}) tournamentId:number|null;
  @Column() action:string; @Column() entity:string; @Column({type:'int',nullable:true}) entityId:number|null;
  @Column({type:'jsonb',default:()=>"'{}'"}) details:any;
}
@Entity('news') export class News extends Base {
  @Column({type:'jsonb',nullable:true}) content:import('../../shared/news-blocks.js').StoryContent|null;
  @Column({type:'int',nullable:true}) featuredOrder:number|null;
  @Column() title:string; @Column({type:'text'}) body:string; @Column({default:'Сообщество'}) category:string;
  @Column({default:false}) published:boolean;
  @Column({type:'varchar',length:200,nullable:true,unique:true}) slug:string|null;
  @Column({type:'text',default:''}) excerpt:string;
  @Column({type:'varchar',nullable:true}) coverUrl:string|null;
  @Column({type:'timestamptz',nullable:true}) publishedAt:Date|null;
  @Column({default:false}) slugLocked:boolean;
  @Column({type:'int',nullable:true}) authorUserId:number|null;
  @Column({type:'int',nullable:true}) updatedByUserId:number|null;
  @Column({type:'timestamptz',nullable:true}) deletedAt:Date|null;
}
@Entity('officials') export class Official extends Base {
  @Column() name:string;
  @Column({unique:true}) nameKey:string;
  @Column({type:'jsonb'}) roles:string[];
  @Column({default:true}) active:boolean;
}
@Entity('gallery_items') export class GalleryItem extends Base {
  @Column() kind:string;
  @Column() title:string;
  @Column({type:'varchar',nullable:true}) photoUrl:string|null;
  @Column({default:''}) videoUrl:string;
}
export const ENTITIES=[Official,GalleryItem,Community,Season,User,Assignment,Team,Player,Tournament,Registration,Series,Match,Revision,Audit,News];
