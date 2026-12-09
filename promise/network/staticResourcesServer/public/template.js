const uploadedAvatarKey = null


avatar.addEventListener('change', (e) => {
    const file = e.target.files[0]
    console.log('====', e.target.files)
    const xhr = new XMLHttpRequest();
    xhr.setRequestHeader('Content-Type', 'application/json')
    xhr.responseType = 'json'
    xhr.open('POST', 'http://localhost:3001/getUploadKey')
    // xhr.send(form)
})


document.getById('btn').addEventListener('click', (e) => {
    const username = username.value
    const gender = gender.value
    if (username && gender && uploadedAvatarKey) {
        const form = new FormData()
        form.append('username', username)
        form.append('gender', gender)
        form.append('avatar', uploadedAvatarKey)
        const xhr = new XMLHttpRequest();
        xhr.setRequestHeader('Content-Type', 'application/json')
        xhr.responseType = 'json'
        xhr.open('POST', 'http://localhost:3001/createUser')
        xhr.send(form)
    }
})

