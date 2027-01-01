# Publish the assignment to GitHub

The delivered project archive includes the local Git history. Extract it, open the Sweety folder in a terminal, and verify that the history is present:

```powershell
git status
git log --oneline
```

Create an **empty** public repository on GitHub named Sweety under your account. Do not initialize it with a README, .gitignore or license because the local project already has commits.

In the extracted Sweety folder:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/Sweety.git
git push -u origin main
```

Use your own GitHub sign-in when prompted. Do not paste credentials into the URL or commit real secrets. Verify the public repository opens and the CI workflow completes. The final submission URL should be the actual repository link.

If the archive is not a Git repository after extraction, check that the hidden `.git` folder was extracted. Do not create a new repository with a single commit; preserving the existing milestone commits is part of the assignment.

Before submitting, run the app yourself, inspect the source and tests, and make any improvements you can explain. The submitted project should reflect work you understand and can maintain. Follow the hiring company's policy on AI-assisted work.
