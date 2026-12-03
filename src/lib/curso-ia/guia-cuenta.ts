import { COHORTE } from './cohorte'

// Guía para crear la cuenta gratuita de Claude antes del curso (solo en español).
// Fuente: formacion-mapa/curso-ia/diciembre/08-guia-cuenta.md. Decisiones de Sergio (3 dic 2026):
// "Continuar con Google" es el camino principal; quien no quiera dar el celular hace el curso
// con Gemini; se acepta gente que solo tenga celular, pero se recomienda computador o tableta.
// Las capturas se agregan cuando Sergio las tome con la cuenta de prueba.

export const GUIA_CUENTA_PATH = '/es/curso-ia/cuenta'
export const GUIA_CUENTA_URL = `https://sergiomonsalve.com${GUIA_CUENTA_PATH}`

export type GuideStep = { title: string; body: string[]; aside?: string[] }

export const GUIA_CUENTA = {
  title: 'Crea tu cuenta gratuita de Claude',
  lede: 'Para no perder tiempo en la primera clase, crea tu cuenta antes. Es gratis, toma unos 5 minutos y no te pide tarjeta.',
  needs: [
    'Un computador o tableta con internet. Es lo más cómodo para las clases.',
    'Tu cuenta de Gmail, si tienes.',
    'Tu celular, porque te llega un código por mensaje de texto.'
  ],
  phoneOnly:
    '¿Solo tienes celular? También sirve. Haz los mismos pasos desde el navegador del celular (Chrome) o con la app Claude. Algunos botones cambian de lugar; si te enredas, me escribes.',
  steps: [
    {
      title: 'Entra a la página',
      body: ['Abre el navegador (Chrome, Edge o el que uses) y escribe arriba, en la barra de direcciones: claude.ai']
    },
    {
      title: 'Dale "Continuar con Google"',
      body: [
        'Escoge tu cuenta de Gmail. Te puede pedir tu clave de Gmail, como cuando entras a tu correo.',
        'Con esa misma cuenta vas a poder usar también Gemini, que es nuestro plan B.'
      ],
      aside: [
        '¿No tienes Gmail? No pasa nada. Dale "Continuar con correo" y escribe el correo que uses.',
        'Te llega un mensaje con el asunto "Secure link to log in to Claude.ai" (puede venir en inglés): haz clic en el enlace. Si no aparece en unos minutos, búscalo en Spam o Correo no deseado.',
        'Claude no usa clave: cada vez que entres con tu correo te manda un enlace nuevo, y eso es normal.'
      ]
    },
    {
      title: 'Pon tu número de celular',
      body: [
        'Claude le pide el celular a todas las personas nuevas; no se puede saltar.',
        'Escoge Colombia (+57), escribe tu número y espera el mensaje de texto con un código de 6 números. Escríbelo en la pantalla.'
      ]
    },
    {
      title: 'Completa tus datos',
      body: [
        'Te pregunta tu nombre (o cómo quieres que te llame) y te pide aceptar las condiciones.',
        'Puede que te haga una o dos preguntas sobre para qué lo vas a usar; responde lo que quieras, no cambia nada.'
      ]
    },
    {
      title: 'Si te ofrece un plan de pago, no lo tomes',
      body: [
        'Puede aparecer una pantalla con planes (Pro, Max). El curso es con el plan gratis: busca la opción para seguir gratis o cierra esa ventana.'
      ]
    },
    {
      title: 'Haz la prueba',
      body: [
        'En la caja para escribir pon: "Hola, me llamo [tu nombre] y voy a empezar un curso de IA." y presiona Enter. Si te responde, ¡listo!'
      ]
    },
    {
      title: 'Revisa que la memoria esté prendida',
      body: [
        'La memoria hace que Claude recuerde lo que le cuentas de una conversación a otra. La usamos desde la primera clase. En el plan gratis viene prendida, pero revisa:',
        'Abajo a la izquierda, haz clic en tu nombre o tu inicial → Configuración (Settings) → Tu Claude (Your Claude) → que "Generar memoria a partir de los chats" (Generate memory from chats) esté encendido.',
        'En la clase vemos juntos qué recuerda, cómo cambiarlo y cómo borrarlo.'
      ]
    },
    {
      title: 'Escríbeme "listo" ✅ por WhatsApp',
      body: [`Al ${COHORTE.whatsapp.display}. Así sé que llegas con todo.`]
    }
  ] as GuideStep[],
  troubles: {
    title: 'Si algo falla con el celular',
    items: [
      'No te llega el código: espera unos 5 minutos. Si nada, dale "Intentar de nuevo" (Try again), revisa el número y vuelve a pedirlo. Usa siempre el último código; los anteriores dejan de servir.',
      'Te dice que el número ya está en uso: un mismo celular sirve para máximo 3 cuentas. Si en la casa ya lo usaron otras personas, prueba con otro.',
      'Solo tienes teléfono fijo: no sirve; tiene que ser un celular que reciba mensajes de texto. Puedes pedirle a alguien de confianza el suyo solo para el código, pero ese número queda pegado a tu cuenta y no se puede cambiar.',
      'No quieres dar tu número: lo entiendo y está bien. Haces todo el curso con Gemini (abajo): los ejercicios funcionan igual.'
    ]
  },
  planB: {
    title: 'Plan B: Gemini',
    intro:
      'Si no quieres dar el celular, si Claude no te deja crear la cuenta o si el día de la clase te dice que llegaste al límite de mensajes, usamos Gemini, la IA de Google. Es gratis y entras con tu Gmail.',
    steps: [
      'Escribe en la barra de direcciones: gemini.google.com',
      'Entra con tu cuenta de Gmail.',
      'Escribe el mismo saludo de prueba del paso 6.'
    ],
    outro: 'Aunque Claude te funcione, déjalo probado. Así, si un día Claude se pone lento, cambias en un minuto.'
  },
  help: 'Si te enredas, no pasa nada: escríbeme por WhatsApp, o conéctate 15 minutos antes de la primera clase y la creamos juntos.'
} as const
