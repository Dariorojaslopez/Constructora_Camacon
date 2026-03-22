import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from '../../../../src/infrastructure/auth/tokens';
import prisma from '../../../../src/lib/prisma';

function normalizeDate(date: string): Date | null {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCHours(0, 0, 0, 0);
  return d;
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
      include: { ensayosObra: { orderBy: { createdAt: 'asc' } } },
    });

    return NextResponse.json({
      exists: Boolean(informe),
      ensayos: (informe?.ensayosObra ?? []).map((e) => ({
        id: e.id,
        materialActividad: e.materialActividad,
        tipoEnsayo: e.tipoEnsayo,
        idMuestra: e.idMuestra,
        laboratorio: e.laboratorio,
        localizacion: e.localizacion,
        resultado: e.resultado,
        observacion: e.observacion,
      })),
    });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al cargar ensayos' }, { status: 500 });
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
      ensayos?: Array<{
        materialActividad: string;
        tipoEnsayo: string;
        idMuestra: string;
        laboratorio: string;
        localizacion: string;
        resultado: string;
        observacion?: string | null;
      }>;
    };

    const projectId = body.projectId;
    const dateStr = body.date;
    if (!projectId || !dateStr) {
      return NextResponse.json({ error: 'projectId y date son requeridos' }, { status: 400 });
    }

    const date = normalizeDate(dateStr);
    if (!date) return NextResponse.json({ error: 'Fecha no válida' }, { status: 400 });

    const items = Array.isArray(body.ensayos) ? body.ensayos : [];
    const cleaned = items
      .map((e) => {
        const materialActividad = String(e.materialActividad ?? '').trim();
        const tipoEnsayo = String(e.tipoEnsayo ?? '').trim();
        const idMuestra = String(e.idMuestra ?? '').trim();
        const laboratorio = String(e.laboratorio ?? '').trim();
        const localizacion = String(e.localizacion ?? '').trim();
        const resultado = String(e.resultado ?? '').trim();
        const observacion = typeof e.observacion === 'string' ? e.observacion.trim() : null;

        return {
          materialActividad,
          tipoEnsayo,
          idMuestra,
          laboratorio,
          localizacion,
          resultado,
          observacion,
        };
      })
      .filter((e) => e.materialActividad && e.tipoEnsayo && e.idMuestra && e.laboratorio && e.localizacion && e.resultado);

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
        },
        select: { id: true },
      });
      informeId = created.id;
    } else {
      await prisma.informeDiario.update({ where: { id: informeId }, data: { userId } });
    }

    await prisma.ensayoObra.deleteMany({ where: { informeId } });
    if (cleaned.length > 0) {
      await prisma.ensayoObra.createMany({
        data: cleaned.map((e) => ({
          ...e,
          informeId: informeId as string,
        })),
      });
    }

    const saved = await prisma.ensayoObra.findMany({
      where: { informeId: informeId as string },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({
      ok: true,
      ensayos: saved.map((e) => ({
        id: e.id,
        materialActividad: e.materialActividad,
        tipoEnsayo: e.tipoEnsayo,
        idMuestra: e.idMuestra,
        laboratorio: e.laboratorio,
        localizacion: e.localizacion,
        resultado: e.resultado,
        observacion: e.observacion,
      })),
    });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al guardar ensayos' }, { status: 500 });
  }
}

