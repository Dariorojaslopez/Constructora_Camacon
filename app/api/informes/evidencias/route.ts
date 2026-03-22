import { NextRequest, NextResponse } from 'next/server';
import prisma from '../../../../src/lib/prisma';
import { verifyAccessToken } from '../../../../src/infrastructure/auth/tokens';

function normalizeDate(date: string): Date | null {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function parseUrls(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map(String);
      if (typeof parsed === 'string') return [parsed];
    } catch {
      // fallback: treat as single url or comma-separated
    }
    if (value.includes(',')) return value.split(',').map((s) => s.trim()).filter(Boolean);
    return [value];
  }
  return [];
}

function padNumber(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export async function GET(req: NextRequest) {
  try {
    const authCookie = req.cookies.get('access_token')?.value;
    if (!authCookie) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    verifyAccessToken(authCookie);

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const dateStr = searchParams.get('date');
    if (!projectId || !dateStr) {
      return NextResponse.json({ error: 'projectId y date son requeridos' }, { status: 400 });
    }

    const date = normalizeDate(dateStr);
    if (!date) return NextResponse.json({ error: 'Fecha no válida' }, { status: 400 });

    const informe = await prisma.informeDiario.findFirst({
      where: { projectId, date },
      select: {
        registroFotografico: true,
        observacionesGenerales: true,
        observaciones: true,
        responsableDiligenciamiento: true,
        residenteObra: true,
        auxiliarIngenieria: true,
        vistoBuenoDirectorObra: true,
        evidenciasUrl: true,
      },
    });

    return NextResponse.json({
      exists: Boolean(informe),
      registroFotografico: informe?.registroFotografico ?? false,
      observacionesGenerales: informe?.observacionesGenerales ?? '',
      observaciones: informe?.observaciones ?? '',
      responsableDiligenciamiento: informe?.responsableDiligenciamiento ?? '',
      residenteObra: informe?.residenteObra ?? '',
      auxiliarIngenieria: informe?.auxiliarIngenieria ?? '',
      vistoBuenoDirectorObra: informe?.vistoBuenoDirectorObra ?? '',
      evidenciaUrls: parseUrls(informe?.evidenciasUrl),
    });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al cargar evidencias' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCookie = req.cookies.get('access_token')?.value;
    if (!authCookie) return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    const payload = verifyAccessToken(authCookie);
    const userId = payload.sub as string;

    const body = (await req.json()) as {
      projectId?: string;
      date?: string;
      jornada?: string;
      registroFotografico?: boolean;
      observacionesGenerales?: string;
      observaciones?: string;
      responsableDiligenciamiento?: string;
      residenteObra?: string;
      auxiliarIngenieria?: string;
      vistoBuenoDirectorObra?: string;
      evidenciaUrls?: string[];
    };

    const projectId = body.projectId;
    const dateStr = body.date;
    if (!projectId || !dateStr) {
      return NextResponse.json({ error: 'projectId y date son requeridos' }, { status: 400 });
    }

    const date = normalizeDate(dateStr);
    if (!date) return NextResponse.json({ error: 'Fecha no válida' }, { status: 400 });

    const evidenciaUrls = Array.isArray(body.evidenciaUrls) ? body.evidenciaUrls : [];

    const informe = await prisma.informeDiario.findFirst({
      where: { projectId, date },
      select: { id: true },
    });

    let informeId = informe?.id;
    if (!informeId) {
      const maxByProject = await prisma.informeDiario.aggregate({
        where: { projectId },
        _max: { informeConsecutivo: true, centroTrabajoConsecutivo: true },
      });
      const nextInformeConsecutivo = (maxByProject._max.informeConsecutivo ?? 0) + 1;
      const nextCentroTrabajoConsecutivo = (maxByProject._max.centroTrabajoConsecutivo ?? 0) + 1;
      const year = date.getUTCFullYear();
      const informeNo = `IDO-${year}-${padNumber(nextInformeConsecutivo, 3)}`;
      const centroTrabajo = `CT-${padNumber(nextCentroTrabajoConsecutivo, 3)}`;

      const created = await prisma.informeDiario.create({
        data: {
          userId,
          projectId,
          date,
          jornada: body.jornada ?? 'Diurna',
          informeConsecutivo: nextInformeConsecutivo,
          informeNo,
          centroTrabajoConsecutivo: nextCentroTrabajoConsecutivo,
          centroTrabajo,
          registroFotografico: Boolean(body.registroFotografico),
          observacionesGenerales: body.observacionesGenerales ?? null,
          observaciones: body.observaciones ?? null,
          responsableDiligenciamiento: body.responsableDiligenciamiento ?? null,
          residenteObra: body.residenteObra ?? null,
          auxiliarIngenieria: body.auxiliarIngenieria ?? null,
          vistoBuenoDirectorObra: body.vistoBuenoDirectorObra ?? null,
          evidenciasUrl: JSON.stringify(evidenciaUrls),
        },
        select: { id: true },
      });
      informeId = created.id;
    } else {
      await prisma.informeDiario.update({
        where: { id: informeId },
        data: {
          userId,
          registroFotografico: Boolean(body.registroFotografico),
          observacionesGenerales: body.observacionesGenerales ?? null,
          observaciones: body.observaciones ?? null,
          responsableDiligenciamiento: body.responsableDiligenciamiento ?? null,
          residenteObra: body.residenteObra ?? null,
          auxiliarIngenieria: body.auxiliarIngenieria ?? null,
          vistoBuenoDirectorObra: body.vistoBuenoDirectorObra ?? null,
          evidenciasUrl: JSON.stringify(evidenciaUrls),
        },
      });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al guardar evidencias' }, { status: 500 });
  }
}

