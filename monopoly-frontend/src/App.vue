<template>
  <div>
    <nav>
      <RouterLink to="/konto">Konto</RouterLink> |
      <RouterLink to="/lobby">Wybór lobby</RouterLink> |
      <RouterLink to="/profil">Profil</RouterLink>
    </nav>

    <hr>

    <router-view />
  </div>
</template>