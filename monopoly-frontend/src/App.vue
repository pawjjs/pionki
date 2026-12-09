<template>
  <div>
    <nav class="menu">
      <RouterLink to="/konto">Konto</RouterLink>
      <RouterLink to="/lobby">Wybór lobby</RouterLink>
      <RouterLink to="/profil">Profil</RouterLink>
    </nav>

    <router-view />
  </div>
</template>

<style scoped>
.menu {
  background-color: #9e2424;
  padding: 15px;
  display: flex;
  justify-content: center;
  gap: 30px;
}

.menu a {
  color: white;
  text-decoration: none;
  font-size: 16px;
}

.menu a:hover {
  color: #ffcccc;
  text-decoration: underline;
}
</style>