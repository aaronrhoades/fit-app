<sub>Disclaimer: This README file was at least partially generated with AI. Human reviewed, but may contain errors. Application was already deployed at time of README generation, so deployment instructions have not been tested.</sub>

# Fit App (Overtone)

Fit App is a fitness application with an Angular/Ionic frontend and an ASP.NET Core API. It supports workout browsing, workout details, profile/authentication UI (WIP), and an admin asset workflow that stores file metadata in PostgreSQL and binary files in Amazon S3.

The frontend can be built as a web PWA or packaged for Android/iOS with Capacitor. The API also acts as the Asset Server: it creates S3 presigned upload URLs and deletes S3 objects. The frontend contacts CloudFront directly to construct and access asset URLs.

## Architecture

```text
Angular/Ionic/Capacitor
  -> ASP.NET Core API
       -> PostgreSQL (connection from AWS Secrets Manager)
       -> Amazon S3 (presigned uploads and deletes)
            -> Amazon CloudFront (asset delivery)
```

### Frontend

- Angular 22 with standalone components and lazy-loaded routes
- Ionic UI components
- NgRx Signals for state
- Angular PWA service worker
- Capacitor 8 Android/iOS projects
- Production API: `https://api.overtone.fit`
- Production asset CDN: `https://assets.overtone.fit`

The frontend routes include home, workouts, workout details, login, and an admin asset area.

### Backend

- ASP.NET Core 10 / .NET 10
- Entity Framework Core with PostgreSQL (Code First)
- AWS Secrets Manager for the database connection string
- AWS S3 for asset storage
- CORS, Swagger (development only), health endpoint, and HSTS

The API currently reads the AWS secret `FitAppProd/RDS/Postgres` from `us-east-1`. The secret JSON must contain `host`, `port`, `dbname`, `username`, and `password`.

## Repository layout

```text
FitAppAngular/       Angular/Ionic/Capacitor frontend
FitAppApi/           ASP.NET Core API
.github/workflows/   AWS frontend and backend deployments
fit-app.sln          .NET solution
```

## Prerequisites

- Node.js 24 and npm 11
- .NET 10 SDK
- AWS credentials with access to the configured Secrets Manager secret
- An AWS RDS PostgreSQL database
- AWS account resources described in [AWS deployment](#aws-deployment)

## Local development

The API always retrieves the database connection string from AWS Secrets Manager, even in Development. Configure an AWS profile or environment credentials before starting it.

From the repository root:

```bash
cd FitAppAngular
npm ci
npm start
```

`npm start` runs both:

- Angular dev server at `http://localhost:4200`
- ASP.NET Core API at `http://localhost:5192`

Alternatively, open the repository in VS Code, select the **Full stack: FitApp** debugging profile in the Run and Debug view, and press **F5**. This launches the Angular frontend and API together and enables API debugging.

The development environment uses:

- `FitAppAngular/src/environments/environment.development.ts`
- `FitAppApi/appsettings.Development.json`

Development CORS allows `http://localhost:4200`.

Useful local URLs:

- Frontend: `http://localhost:4200`
- API health: `http://localhost:5192/health`
- Swagger: `http://localhost:5192`

To run only one side:

```bash
# From FitAppAngular/
npm run start:angular

# From the repository root
dotnet watch --project FitAppApi/FitAppApi.csproj
```

## Validation commands

Run frontend checks from `FitAppAngular/`:

```bash
npm run lint
npm test # or ng test
npm run build
```

Run the backend build from the repository root:

```bash
dotnet build fit-app.sln
```

The frontend production build is written to `FitAppAngular/dist/fit-app/browser`.

## Asset Server

The Asset Server is a logical API component implemented by `FitAppApi/Controllers/AssetServerController.cs`; it is not a separate deployable service. It uses a dedicated S3 bucket for uploaded assets, separate from the S3 bucket that hosts the Angular frontend.

The asset bucket and its CloudFront domain must be configured in `FitAppApi/appsettings.json` under `AWS-Assets`. The frontend's production `assetServerUrl` must also point to the corresponding CloudFront/custom domain.

The frontend upload flow is:

1. `GET /asset-server/upload-url?fileName=...&contentType=...`
2. The API creates a unique `uploads/<guid>_<fileName>` S3 key and returns a 15-minute presigned PUT URL.
3. The browser uploads the file directly to S3.
4. The frontend saves asset metadata through `POST /asset`.
5. The frontend constructs asset URLs from the configured CloudFront domain and accesses assets directly from CloudFront.

The Asset Server API also exposes endpoints for:

- `GET /asset-server/view-url?fileKey=...`
- `GET /asset-server/list`
- `DELETE /asset-server/delete?fileKey=...`

The frontend currently does not call the `view-url` endpoint; it constructs the CloudFront URL directly from `environment.assetServerUrl`.

The API's asset metadata endpoints are `/asset`, `/asset/{id}`, with POST and PUT operations.

## AWS deployment

The repository includes two GitHub Actions workflows:

- `.github/workflows/deploy-backend.yaml` publishes the API and deploys it to Elastic Beanstalk.
- `.github/workflows/deploy-frontend.yaml` builds Angular, syncs it to S3, and invalidates CloudFront.

Both workflows run for pushes to `main` and for pull requests that change their respective directories.

### 1. Create the database and secret

Create a PostgreSQL RDS instance and an AWS Secrets Manager secret named:

```text
FitAppProd/RDS/Postgres
```

The secret must be in `us-east-1` and contain:

```json
{
  "host": "database-host",
  "port": "5432",
  "dbname": "fit_app",
  "username": "fit_app",
  "password": "replace-me"
}
```

The API currently hard-codes both the secret name and `us-east-1` in `FitAppApi/AWS/SecretManagerService.cs`.

### 2. Create the Asset Server bucket and CDN

Create a dedicated private S3 bucket for uploaded assets, separate from the frontend static-hosting bucket, and configure CORS so the browser can use the presigned PUT URL:

```json
[
  {
    "AllowedOrigins": [
        "https://overtone.fit",
        "https://www.overtone.fit",
        "http://localhost:4200",
        "http://localhost",
        "capacitor://localhost"
    ],
    "AllowedMethods": [
        "PUT",
        "GET",
        "HEAD"
    ],
    "AllowedHeaders": ["*"], //note: could this be changed to "Content-Type"?
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

Create a CloudFront distribution whose origin is the private S3 bucket. Use Origin Access Control (OAC), and point the distribution to the bucket. The default CloudFront domain or custom domain becomes the asset CDN URL.

Update:

- `FitAppApi/appsettings.json` (`AWS-Assets:BucketName`)
- `FitAppApi/appsettings.json` (`AWS-Assets:CloudFrontDomain`)
- `FitAppAngular/src/environments/environment.ts` (`assetServerUrl`)

The production frontend currently uses `https://assets.overtone.fit`; replace that with your CloudFront/custom domain.

### 3. Configure the backend environment

Create an Elastic Beanstalk application/environment using a .NET 10 platform. Set:

```text
ASPNETCORE_ENVIRONMENT=Production
```

The Elastic Beanstalk instance role must allow:

- `secretsmanager:GetSecretValue` for `FitAppProd/RDS/Postgres`
- `s3:PutObject`, `s3:DeleteObject`, and `s3:ListBucket` for the asset bucket

Update `FitAppApi/appsettings.Production.json` so `AllowedOrigins` contains the exact frontend origins, including HTTPS and any `www` variant. The backend deployment workflow publishes `FitAppApi` and deploys the resulting zip.

The API health endpoint for Elastic Beanstalk checks is:

```text
/health
```

### 4. Configure the frontend bucket and CDN

Create an S3 bucket for the Angular static files and a CloudFront distribution for it. Configure CloudFront to serve `index.html` for SPA routes:

- `403` -> `/index.html` with status `200`
- `404` -> `/index.html` with status `200`

Update `FitAppAngular/src/environments/environment.ts`:

```ts
export const environment = {
  production: true,
  apiUrl: 'https://your-api.example',
  assetServerUrl: 'https://your-assets.example',
};
```

The frontend workflow uploads `FitAppAngular/dist/fit-app/browser` to S3 and invalidates `/*` in CloudFront.

### 5. Add GitHub Actions secrets

Add these repository secrets:

| Secret | Purpose |
| --- | --- |
| `AWS_ACCESS_KEY_ID` | Deployment AWS access key |
| `AWS_SECRET_ACCESS_KEY` | Deployment AWS secret key |
| `AWS_REGION` | AWS region used by the workflows |
| `ELASTIC_BEANSTALK_APPLICATION_NAME` | Backend Elastic Beanstalk application |
| `ELASTIC_BEANSTALK_ENVIRONMENT_NAME` | Backend Elastic Beanstalk environment |
| `S3_BUCKET_NAME` | Frontend static-site S3 bucket |
| `CLOUDFRONT_DISTRIBUTION_ID` | Frontend CloudFront distribution |

The deployment identity must be able to deploy the Elastic Beanstalk application, upload to the frontend S3 bucket, and create CloudFront invalidations.

After the AWS resources and GitHub secrets are configured, push the relevant project directory to `main` to trigger deployment. The workflows also run for pull requests that change their project directory.
