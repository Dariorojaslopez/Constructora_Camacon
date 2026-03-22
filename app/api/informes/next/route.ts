import { NextRequest, NextResponse } from 'next/server';
import { verifyAccessToken } from '../../../../src/infrastructure/auth/tokens';
import prisma from '../../../../src/lib/prisma';

function padNumber(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

export async function GET(req: NextRequest) {
  try {
    const authCookie = req.cookies.get('access_token')?.value;
    if (!authCookie) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }
    verifyAccessToken(authCookie);

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const dateParam = searchParams.get('date'); // YYYY-MM-DD (opcional)
    if (!projectId) {
      return NextResponse.json({ error: 'projectId es requerido' }, { status: 400 });
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, isActive: true },
      select: { id: true },
    });
    if (!project) {
      return NextResponse.json({ error: 'Obra no encontrada o inactiva' }, { status: 400 });
    }

    const now = new Date();
    const baseDate = dateParam ? new Date(dateParam) : new Date(now.toISOString().slice(0, 10));
    if (Number.isNaN(baseDate.getTime())) {
      return NextResponse.json({ error: 'date no válida' }, { status: 400 });
    }
    baseDate.setUTCHours(0, 0, 0, 0);

    const existing = await prisma.informeDiario.findFirst({
      where: { projectId, date: baseDate },
      select: {
        id: true,
        informeNo: true,
        centroTrabajo: true,
        frenteObra: true,
        contratista: true,
        encargadoReporte: true,
        cargo: true,
        horaEntrada: true,
        horaSalida: true,
        huboSuspension: true,
        motivoSuspension: true,
        horaSuspension: true,
        horaReinicio: true,
        tipoClima: true,
        horasClima: true,
      },
    });

    if (existing) {
      return NextResponse.json({
        date: baseDate.toISOString().slice(0, 10),
        informeNo: existing.informeNo,
        centroTrabajo: existing.centroTrabajo,
        existing: true,
        fields: {
          frenteObra: existing.frenteObra ?? '',
          contratista: existing.contratista ?? '',
          encargadoReporte: existing.encargadoReporte ?? '',
          cargo: existing.cargo ?? '',
          horaEntrada: existing.horaEntrada ?? '',
          horaSalida: existing.horaSalida ?? '',
          huboSuspension: existing.huboSuspension ?? false,
          motivoSuspension: existing.motivoSuspension ?? '',
          horaSuspension: existing.horaSuspension ?? '',
          horaReinicio: existing.horaReinicio ?? '',
          tipoClima: existing.tipoClima ?? '',
          horasClima: existing.horasClima ?? 0,
        },
      });
    }

    const maxByProject = await prisma.informeDiario.aggregate({
      where: { projectId },
      _max: { informeConsecutivo: true, centroTrabajoConsecutivo: true },
    });
    const nextInformeConsecutivo = (maxByProject._max.informeConsecutivo ?? 0) + 1;
    const nextCentroTrabajoConsecutivo = (maxByProject._max.centroTrabajoConsecutivo ?? 0) + 1;

    const year = baseDate.getUTCFullYear();
    const informeNo = `IDO-${year}-${padNumber(nextInformeConsecutivo, 3)}`;
    const centroTrabajo = `CT-${padNumber(nextCentroTrabajoConsecutivo, 3)}`;

    return NextResponse.json({
      date: baseDate.toISOString().slice(0, 10),
      informeNo,
      centroTrabajo,
      existing: false,
    });
  } catch (error: unknown) {
    const err = error as { name?: string };
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'Error al calcular consecutivos' }, { status: 500 });
  }
}

