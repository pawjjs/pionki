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

function sprawdzHasla() {
  komunikat.value = ''

  if (!nazwaUzytkownika.value || !haslo.value || !powtorzHaslo.value) {
    komunikat.value = 'Uzupełnij wszystkie pola!'
    return
  }

  if (haslo.value.length < 6) {
    komunikat.value = 'Hasło musi mieć co najmniej 6 znaków!'
    return
  }

  if (haslo.value !== powtorzHaslo.value) {
    komunikat.value = 'Podane hasła nie są takie same!'
    return
  }

  komunikat.value = 'Formularz jest poprawny!'
  return true
}

async function zarejestrujUzytkownika() {
  komunikat.value = ''

  if (!sprawdzHasla()) {
    return
  }
    try {
    const odpowiedz = await fetch('http://localhost:3000/users/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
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
  } catch (blad) {
    komunikat.value = 'Nie udało się połączyć z serwerem.'
  }
}

async function zalogujUzytkownika() {
  komunikat.value = ''

  if (!nazwaUzytkownika.value || !haslo.value) {
    komunikat.value = 'Uzupełnij wszystkie pola!'
    return
  }

  try {
    const odpowiedz = await fetch('http://localhost:3000/users/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username: nazwaUzytkownika.value,
        password: haslo.value
      })
    })

    const dane = await odpowiedz.json()

    if (odpowiedz.ok) {
     localStorage.setItem('token', dane.accessToken)
     router.push('/lobby')
    }else {
      komunikat.value = 'Nieprawidłowa nazwa użytkownika lub hasło.'
    }
  } catch (blad) {
    komunikat.value = 'Nie udało się połączyć z serwerem.'
  }
}

</script>

<template>
  <div>
    <h1 v-if="czyLogowanie">Logowanie</h1>
    <h1 v-else>Rejestracja</h1>

    <form @submit.prevent>
      <div>
        <label>Nazwa użytkownika:</label>
        <input v-model="nazwaUzytkownika" type="text">
      </div>

      <div>
        <label>Hasło:</label>
        <input v-model="haslo" type="password">
      </div>

      <div v-if="!czyLogowanie">
        <label>Powtórz hasło:</label>
        <input v-model="powtorzHaslo" type="password">
      </div>

      <button type="button" @click="zarejestrujUzytkownika" v-if="!czyLogowanie">
       Zarejestruj się
      </button>

      <button type="button" @click="zalogujUzytkownika" v-else>
        Zaloguj się
      </button>
    </form>

    <p v-if="czyLogowanie">
      Nie masz konta?
      <button @click="zmienFormularz">Zarejestruj się</button>
    </p>

    <p v-else>
      Masz już konto?
      <button @click="zmienFormularz">Zaloguj się</button>
    </p>

    <p v-if="komunikat">
      {{ komunikat }}
    </p>
  </div>
</template>