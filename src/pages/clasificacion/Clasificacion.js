// clasificacion.js corregido para estructura de partidos horizontal

import './clasificacion.css'

import { Button } from '../../components/button/button.js'

import {
  calendario,
  getJornadaActual,
  setJornadaActual,
  getResultados,
  saveResultado,
  saveResultadoNew,
  clearJornadaResultados,
  resetLeague,
  parseJwt,
  apiCatch
} from '../../utils/data.js'

// ======================================================
// ESCUDOS DE LOS EQUIPOS
// ======================================================

const escudos = {
  'ARSENAL GETAFE': '/assets/escudos/arsenal-getafe.png',
  'BRAVO GETAFE': '/assets/escudos/bravo-getafe.png',
  'CELTIC DE ESPARTA': '/assets/escudos/celtic-de-esparta.png',
  'CHACARITAS GETAFE': '/assets/escudos/chacaritas-getafe.png',
  'DEPORTIVO GETAFE': '/assets/deportivo.png',
  'G.E AIRBUS': '/assets/escudos/ge-airbus.png',
  'LOS BRASAS': '/assets/escudos/los-brasas.png',
  'OLIMPIC DE UCRANIA': '/assets/escudos/olimpic-de-ucrania.png',
  'SAN FRANCIS FC': '/assets/escudos/san-francis-fc.png',
  'CAFETEROS FC': '/assets/escudos/cafeteros-fc.png',
  'CERVEZAS CLUB': '/assets/escudos/cervezas-club.png'
}

// ======================================================
// SANCIONES
// ======================================================

async function getSanciones() {
  return await apiCatch('/sanciones/teams')
}

async function saveSancion(nombre, puntos) {
  return await apiCatch('/sanciones/penalizacion', 'PUT', {
    nombre,
    puntos
  })
}
// ======================================================
// SINCRONIZAR CALENDARIO
// ======================================================

async function sincronizarCalendario() {
  try {
    const resultado = await apiCatch('/league/matches/sync-calendar', 'POST', {
      calendario
    })

    console.log('CALENDARIO SINCRONIZADO:', resultado)

    alert(
      `Calendario sincronizado correctamente.\n\n` +
        `Partidos creados: ${resultado.partidos}\n` +
        `Resultados conservados: ${resultado.resultadosConservados}`
    )
  } catch (error) {
    console.error('ERROR SINCRONIZANDO:', error)
    alert('Error al sincronizar el calendario')
  }
}

//sincronizarCalendario()
// ======================================================
// CLASIFICACIÓN
// ======================================================

export async function Clasificacion() {
  const main = document.querySelector('main')

  if (!main) return

  main.innerHTML = ''

  const container = document.createElement('div')
  container.id = 'clasificacion'

  main.appendChild(container)

  await renderClasificacion(container)

  if (window._clasificacionListener) {
    window.removeEventListener(
      'resultadosUpdated',
      window._clasificacionListener
    )

    window._clasificacionListener = null
  }

  const handler = async () => {
    await renderClasificacion(container)
  }

  window._clasificacionListener = handler

  window.addEventListener('resultadosUpdated', handler)
}

// ======================================================
// RENDER CLASIFICACIÓN
// ======================================================

async function renderClasificacion(container) {
  container.innerHTML = ''

  const resultados = await getResultados()

  container.innerHTML = ''

  const jornada = getJornadaActual()

  const user = parseJwt(localStorage.getItem('token'))

  const sanciones = await getSanciones()

  const equipos = {}

  // ====================================================
  // CREAR EQUIPOS
  // ====================================================

  calendario.flat().forEach((m) => {
    if (m.descansa) return

    if (m.local && !equipos[m.local]) {
      equipos[m.local] = {
        equipo: m.local,
        puntos: 0,
        sancion: 0,
        gf: 0,
        gc: 0,
        id: null,
        jugados: 0,
        ganados: 0,
        empatados: 0,
        perdidos: 0
      }
    }

    if (m.visitante && !equipos[m.visitante]) {
      equipos[m.visitante] = {
        equipo: m.visitante,
        puntos: 0,
        sancion: 0,
        gf: 0,
        gc: 0,
        id: null,
        jugados: 0,
        ganados: 0,
        empatados: 0,
        perdidos: 0
      }
    }
  })

  // ====================================================
  // CALCULAR CLASIFICACIÓN
  // ====================================================

  resultados.forEach((m) => {
    if (m.descansa) return

    const { local, visitante, golesLocal, golesVisitante, _id } = m

    if (!equipos[local] || !equipos[visitante]) {
      return
    }

    if (!equipos[local].id) {
      equipos[local].id = _id
    }

    if (!equipos[visitante].id) {
      equipos[visitante].id = _id
    }

    // Solo se contabilizan partidos con resultado
    if (golesLocal != null && golesVisitante != null) {
      equipos[local].gf += golesLocal
      equipos[local].gc += golesVisitante

      equipos[visitante].gf += golesVisitante
      equipos[visitante].gc += golesLocal

      equipos[local].jugados++
      equipos[visitante].jugados++

      if (golesLocal > golesVisitante) {
        equipos[local].puntos += 3
        equipos[local].ganados++

        equipos[visitante].perdidos++
      } else if (golesLocal < golesVisitante) {
        equipos[visitante].puntos += 3
        equipos[visitante].ganados++

        equipos[local].perdidos++
      } else {
        equipos[local].puntos++
        equipos[visitante].puntos++

        equipos[local].empatados++
        equipos[visitante].empatados++
      }
    }
  })

  // ====================================================
  // APLICAR SANCIONES
  // ====================================================

  Object.values(equipos).forEach((e) => {
    const s = sanciones.find((t) => t.nombre === e.equipo)

    e.sancion = s ? s.penalizacion : 0

    e.puntos -= e.sancion

    if (e.puntos < 0) {
      e.puntos = 0
    }
  })

  // ====================================================
  // TABLA
  // ====================================================

  const tablaWrapper = document.createElement('div')

  tablaWrapper.className = 'tabla-wrapper'

  container.appendChild(tablaWrapper)

  const h2 = document.createElement('h2')

  h2.textContent = `Jornada ${jornada}`

  h2.style.textAlign = 'center'

  tablaWrapper.appendChild(h2)

  const table = document.createElement('table')

  table.className = 'tabla-clasificacion'

  table.innerHTML = `
    <thead>
      <tr>
        <th>Pos</th>
        <th>Equipo</th>
        <th>Puntos</th>
        <th>J</th>
        <th>G</th>
        <th>E</th>
        <th>P</th>
        <th>F</th>
        <th>C</th>
        <th>DIF</th>
        <th>Sanción</th>
      </tr>
    </thead>
  `

  const tbody = document.createElement('tbody')

  Object.values(equipos)
    .sort(
      (a, b) =>
        b.puntos - a.puntos || b.gf - b.gc - (a.gf - a.gc) || b.gf - a.gf
    )
    .forEach((e, index) => {
      const tr = document.createElement('tr')

      if (index === 0) {
        tr.classList.add('primero')
      }

      // FILA DE CLASIFICACIÓN

      tr.innerHTML = `
        <td>${index + 1}</td>
        <td class="equipo-columna"></td>
        <td>${e.puntos}</td>
        <td>${e.jugados}</td>
        <td>${e.ganados}</td>
        <td>${e.empatados}</td>
        <td>${e.perdidos}</td>
        <td>${e.gf}</td>
        <td>${e.gc}</td>
        <td>${e.gf - e.gc}</td>
      `

      // ==================================================
      // ESCUDO Y NOMBRE DEL EQUIPO
      // ==================================================

      const equipoCell = tr.querySelector('.equipo-columna')

      const nombreNormalizado = e.equipo.trim().toUpperCase()

      const rutaEscudo = escudos[nombreNormalizado]

      if (rutaEscudo) {
        const img = document.createElement('img')

        img.src = rutaEscudo
        img.alt = `Escudo ${e.equipo}`
        img.className = 'escudo-clasificacion'

        equipoCell.appendChild(img)
      }

      const nombreEquipo = document.createElement('span')

      nombreEquipo.textContent = e.equipo

      equipoCell.appendChild(nombreEquipo)

      // ==================================================
      // SANCIONES
      // ==================================================

      const sancionCell = document.createElement('td')

      if (user?.rol === 'admin') {
        const input = document.createElement('input')

        input.type = 'number'
        input.value = e.sancion

        input.classList.add('input-sancion')

        sancionCell.appendChild(input)

        const btn = Button(sancionCell, 'Guardar', 'small', 'secondary')

        btn.addEventListener('click', async () => {
          const puntos = Number(input.value)

          await saveSancion(e.equipo, puntos)

          window.dispatchEvent(new Event('resultadosUpdated'))
        })
      } else {
        sancionCell.textContent = e.sancion
      }

      tr.appendChild(sancionCell)

      tbody.appendChild(tr)
    })

  table.appendChild(tbody)

  tablaWrapper.appendChild(table)

  // ====================================================
  // PARTIDOS
  // ====================================================

  const partidosWrapper = document.createElement('div')

  partidosWrapper.className = 'partidos-wrapper'

  container.appendChild(partidosWrapper)

  const jornadaArray = calendario[jornada - 1] || []

  jornadaArray.forEach((m) => {
    // ==================================================
    // FECHA
    // ==================================================

    if (m.fecha) {
      const fechaDiv = document.createElement('div')

      fechaDiv.className = 'fecha'

      fechaDiv.textContent = 'Fecha: ' + formatearFecha(m.fecha)

      partidosWrapper.appendChild(fechaDiv)

      return
    }

    const div = document.createElement('div')

    div.className = 'partido'

    // ==================================================
    // DESCANSA
    // ==================================================

    if (m.descansa) {
      div.textContent = `Descansa: ${m.descansa}`
    } else {
      const guardado = resultados.find(
        (r) => r.local === m.local && r.visitante === m.visitante
      )

      // ==================================================
      // ADMIN
      // ==================================================

      if (user?.rol === 'admin') {
        const inputL = document.createElement('input')

        inputL.type = 'number'
        inputL.min = 0

        inputL.value = guardado?.golesLocal ?? ''

        inputL.dataset.local = m.local

        inputL.dataset.visitante = m.visitante

        inputL.dataset.id = guardado?._id || ''

        const inputV = document.createElement('input')

        inputV.type = 'number'
        inputV.min = 0

        inputV.value = guardado?.golesVisitante ?? ''

        inputV.dataset.local = m.local

        inputV.dataset.visitante = m.visitante

        inputV.dataset.id = guardado?._id || ''

        const contenidoDiv = document.createElement('div')

        contenidoDiv.className = 'contenido-partido'

        const spanLocal = document.createElement('span')

        spanLocal.className = 'equipo-local'

        spanLocal.textContent = m.local

        const spanGuion = document.createElement('span')

        spanGuion.className = 'guion'

        spanGuion.textContent = '-'

        const spanVisitante = document.createElement('span')

        spanVisitante.className = 'equipo-visitante'

        spanVisitante.textContent = m.visitante

        contenidoDiv.appendChild(spanLocal)

        contenidoDiv.appendChild(inputL)

        contenidoDiv.appendChild(spanGuion)

        contenidoDiv.appendChild(inputV)

        contenidoDiv.appendChild(spanVisitante)

        div.appendChild(contenidoDiv)

        const btnGuardar = Button(div, 'Guardar', 'secondary', 'small')

        btnGuardar.addEventListener('click', async () => {
          const local = inputL.dataset.local

          const visitante = inputL.dataset.visitante

          const golesLocal = Number(inputL.value)

          const golesVisitante = Number(inputV.value)

          const id = inputL.dataset.id

          if (id) {
            await saveResultado(id, golesLocal, golesVisitante)
          } else {
            await saveResultadoNew(
              local,
              visitante,
              golesLocal,
              golesVisitante,
              jornada
            )
          }

          window.dispatchEvent(new Event('resultadosUpdated'))
        })
      } else {
        // ==================================================
        // USUARIO NORMAL
        // ==================================================

        div.textContent = `${m.local} ${guardado?.golesLocal ?? '-'} - ${
          guardado?.golesVisitante ?? '-'
        } ${m.visitante}`
      }
    }

    partidosWrapper.appendChild(div)
  })

  // ====================================================
  // BOTONES DE ADMINISTRACIÓN
  // ====================================================

  if (user?.rol === 'admin') {
    // ==================================================
    // BORRAR RESULTADOS DE LA JORNADA
    // ==================================================

    Button(
      partidosWrapper,
      'Borrar Resultados Jornada',
      'danger',
      'small'
    ).addEventListener('click', async () => {
      const confirmar = confirm(
        `¿Seguro que quieres borrar todos los resultados de la jornada ${jornada}?`
      )

      if (!confirmar) {
        return
      }

      try {
        await clearJornadaResultados(jornada)

        window.dispatchEvent(new Event('resultadosUpdated'))
      } catch (error) {
        console.error('Error al borrar los resultados:', error)

        alert('No se han podido borrar los resultados.')
      }
    })

    // ==================================================
    // REINICIAR LIGA
    // SOLO APARECE EN JORNADA 22
    // ==================================================

    if (Number(jornada) === 22) {
      Button(
        partidosWrapper,
        'REINICIAR LIGA',
        'danger',
        'small'
      ).addEventListener('click', async () => {
        const confirmar = confirm(
          '⚠️ ¿ESTÁS SEGURO DE QUE QUIERES REINICIAR LA LIGA?\n\n' +
            'Se borrarán TODOS los resultados de las 22 jornadas.\n\n' +
            'Los partidos, equipos y calendario NO se eliminarán.\n\n' +
            'La clasificación volverá a cero.\n\n' +
            'Esta acción no se puede deshacer.'
        )

        if (!confirmar) {
          return
        }

        try {
          await resetLeague()

          // Volvemos a la jornada 1
          setJornadaActual(1)

          window.dispatchEvent(new Event('resultadosUpdated'))
        } catch (error) {
          console.error('Error al reiniciar la liga:', error)

          alert('No se ha podido reiniciar la liga.')
        }
      })
    }
  }

  // ====================================================
  // NAVEGACIÓN ENTRE JORNADAS
  // ====================================================

  const navDiv = document.createElement('div')

  navDiv.className = 'navegacion-jornada'

  const btnAnterior = Button(navDiv, 'Anterior Jornada', 'secondary', 'small')

  btnAnterior.disabled = jornada <= 1

  btnAnterior.addEventListener('click', () => {
    setJornadaActual(jornada - 1)

    renderClasificacion(container)
  })

  const btnSiguiente = Button(navDiv, 'Siguiente Jornada', 'secondary', 'small')

  btnSiguiente.disabled = jornada >= calendario.length

  btnSiguiente.addEventListener('click', () => {
    setJornadaActual(jornada + 1)

    renderClasificacion(container)
  })

  partidosWrapper.appendChild(navDiv)
}

// ======================================================
// FECHAS
// ======================================================

function parseFecha(f) {
  if (!f) {
    return new Date(0)
  }

  const [d, m, y] = f.split('-').map(Number)

  return new Date(2000 + y, m - 1, d)
}

function formatearFecha(f) {
  const date = parseFecha(f)

  return isNaN(date) ? 'Fecha sin definir' : date.toLocaleDateString('es-ES')
}
