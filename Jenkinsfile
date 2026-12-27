
pipeline {
    agent any

    environment {
        PATH = "/var/lib/jenkins/.bun/bin:${env.PATH}"
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out GoodFood Delivery source code'
                checkout scm
            }
        }

        stage('Check Bun') {
            steps {
                echo 'Checking Bun installation'
                sh 'bun --version'
            }
        }

        stage('Install Dependencies') {
            steps {
                echo 'Installing project dependencies'
                sh 'bun install --frozen-lockfile'
            }
        }

        stage('Unit Tests') {
            steps {
                echo 'Running unit tests using Node.js'
                withCredentials([
                    string(credentialsId: 'foodeye-db-host', variable: 'DB_HOST'),
                    string(credentialsId: 'foodeye-db-port', variable: 'DB_PORT'),
                    string(credentialsId: 'foodeye-db-name', variable: 'DB_NAME'),
                    string(credentialsId: 'foodeye-db-user', variable: 'DB_USER'),
                    string(credentialsId: 'foodeye-db-password', variable: 'DB_PASSWORD')
                ]) {
                    withEnv(['DB_SSL_CA_PATH=/etc/ssl/certs/aws-rds-global-bundle.pem']) {
                        sh 'node ./node_modules/vitest/vitest.mjs run'
                    }
                }
            }
        }

        stage('Lint') {
            steps {
                echo 'Checking code quality'
                sh 'bun run lint'
            }
        }

        stage('SonarQube Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        sh """
                            ${scannerHome}/bin/sonar-scanner \
                            -Dsonar.projectKey=goodfood-delivery \
                            -Dsonar.projectName=GoodFood-Delivery \
                            -Dsonar.sources=src \
                            -Dsonar.exclusions=**/node_modules/**,**/.output/**,**/dist/**,**/coverage/**
                        """
                    }
                }
            }
        }

        stage('Build') {
            steps {
                echo 'Building GoodFood Delivery application'
                sh 'bun run build'
            }
        }
    }

    post {
        success {
            echo 'GoodFood Delivery CI pipeline completed successfully!'
        }

        failure {
            echo 'CI pipeline failed. Please check the Jenkins console output.'
        }

        always {
            echo 'GoodFood Delivery pipeline execution finished.'
        }
    }
}
