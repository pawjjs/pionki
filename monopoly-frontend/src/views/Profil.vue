<script setup>
import { ref, onMounted } from 'vue'

const nazwaUzytkownika = ref('')
const komunikat = ref('')

async function pobierzProfil() {
  const token = localStorage.getItem('token')

  if (!token) {
    komunikat.value = 'Musisz się zalogować!'
    return
  }

  try {
    const odpowiedz = await fetch('http://localhost:3000/users/me', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })

    const dane = await odpowiedz.json()

    if (odpowiedz.ok) {
      nazwaUzytkownika.value = dane.sub
    } else {
      komunikat.value = 'Nie udało się pobrać profilu.'
    }
  } catch (blad) {
    komunikat.value = 'Nie udało się połączyć z serwerem.'
  }
}

onMounted(() => {
  pobierzProfil()
})
</script>

<template>
  <div>
    <h1>Profil użytkownika</h1>

    <p v-if="nazwaUzytkownika">
      Nazwa użytkownika: {{ nazwaUzytkownika }}
    </p>

    <p v-if="komunikat">
      {{ komunikat }}
    </p>
  </div>
</template>