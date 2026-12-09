<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const czyLogowanie = ref(true)
const nazwaUzytkownika = ref('')
const haslo = ref('')
const powtorzHaslo = ref('')
const komunikat = ref('')

function zmienFormularz() {
  czyLogowanie.value = !czyLogowanie.value
  komunikat.value = ''
}

async function zaloguj() {
  komunikat.value = ''

  try {
    const odpowiedz = await fetch('http://localhost:3000/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: nazwaUzytkownika.value,
        password: haslo.value
      })
    })

    const dane = await odpowiedz.json()

    if (odpowiedz.ok) {
      localStorage.setItem('token', dane.accessToken)
      router.push('/lobby')
    } else {
      komunikat.value = 'Nieprawidłowa nazwa użytkownika lub hasło.'
    }
  } catch {
    komunikat.value = 'Nie udało się połączyć z serwerem.'
  }
}

async function zarejestruj() {
  komunikat.value = ''

  if (haslo.value.length < 6) {
    komunikat.value = 'Hasło musi mieć co najmniej 6 znaków.'
    return
  }

  if (haslo.value !== powtorzHaslo.value) {
    komunikat.value = 'Hasła nie są takie same.'
    return
  }

  try {
    const odpowiedz = await fetch('http://localhost:3000/users/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: nazwaUzytkownika.value,
        password: haslo.value
      })
    })

    const dane = await odpowiedz.json()

    if (odpowiedz.ok) {
      komunikat.value = 'Konto zostało utworzone!'
    } else {
      komunikat.value = dane.message || 'Nie udało się utworzyć konta.'
    }
  } catch {
    komunikat.value = 'Nie udało się połączyć z serwerem.'
  }
}
</script>

<template>
  <div class="strona">
    <div class="formularz">
      <h1>PoliPoly</h1>

      <h2>{{ czyLogowanie ? 'Logowanie' : 'Rejestracja' }}</h2>

      <form @submit.prevent="czyLogowanie ? zaloguj() : zarejestruj()">
        <label>Nazwa użytkownika:</label>
        <input v-model="nazwaUzytkownika" type="text" required>

        <label>Hasło:</label>
        <input v-model="haslo" type="password" required>

        <div v-if="!czyLogowanie">
          <label>Powtórz hasło:</label>
          <input v-model="powtorzHaslo" type="password" required>
        </div>

        <button type="submit">
          {{ czyLogowanie ? 'Zaloguj się' : 'Zarejestruj się' }}
        </button>
      </form>

      <p v-if="czyLogowanie">
        Nie masz konta?
        <button class="link" @click="zmienFormularz">
          Zarejestruj się
        </button>
      </p>

      <p v-else>
        Masz już konto?
        <button class="link" @click="zmienFormularz">
          Zaloguj się
        </button>
      </p>

      <p>{{ komunikat }}</p>
    </div>
  </div>
</template>

<style scoped>
.strona {
  min-height: 85vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #eeeeee;
  padding: 20px;
}

.formularz {
  width: 350px;
  padding: 25px;
  background-color: white;
  text-align: center;
}

h1 {
  color: #a32121;
}

label {
  display: block;
  text-align: left;
  margin-top: 15px;
}

input {
  width: 100%;
  padding: 10px;
  border: 1px solid #cccccc;
}

button {
  width: 100%;
  padding: 10px;
  margin-top: 15px;
  background-color: #a32121;
  color: white;
  border: none;
  cursor: pointer;
}

.link {
  width: auto;
  background: none;
  color: #a32121;
  text-decoration: underline;
}
</style>