pipeline {
    agent any

    environment {
        PATH = "/var/lib/jenkins/.bun/bin:${env.PATH}"
    }

    stages {

        stage('Checkout') {
            steps {
                echo 'Checking out Food Delivery source code'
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
                withCredentials([
                    string(credentialsId: 'foodeye-db-host', variable: 'DB_HOST'),
                    string(credentialsId: 'foodeye-db-port', variable: 'DB_PORT'),
                    string(credentialsId: 'foodeye-db-name', variable: 'DB_NAME'),
                    string(credentialsId: 'foodeye-db-user', variable: 'DB_USER'),
                    string(credentialsId: 'foodeye-db-password', variable: 'DB_PASSWORD')
                ]) {
                    withEnv([
                        'DB_SSL_CA_PATH=/etc/ssl/certs/aws-rds-global-bundle.pem'
                    ]) {
                        sh 'node ./node_modules/vitest/vitest.mjs run'
                    }
                }
            }
        }

        stage('Lint') {
            steps {
                echo 'Running ESLint'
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
                echo 'Building Food Delivery application'
                sh 'bun run build'
            }
        }

        stage('Deploy') {
            steps {
                withCredentials([
                    string(credentialsId: 'foodeye-db-host', variable: 'DB_HOST'),
                    string(credentialsId: 'foodeye-db-port', variable: 'DB_PORT'),
                    string(credentialsId: 'foodeye-db-name', variable: 'DB_NAME'),
                    string(credentialsId: 'foodeye-db-user', variable: 'DB_USER'),
                    string(credentialsId: 'foodeye-db-password', variable: 'DB_PASSWORD')
                ]) {
                    sh '''
                        set +x
                        set -eu

                        echo "Deploying Food Delivery application"

                        test -f .output/server/index.mjs

                        mkdir -p /opt/foodebe

                        rm -rf /opt/foodebe/.output

                        cp -a .output /opt/foodebe/

                        python3 - <<'PY'
import os

keys = [
    "DB_HOST",
    "DB_PORT",
    "DB_NAME",
    "DB_USER",
    "DB_PASSWORD"
]

with open("/opt/foodebe/.env.production", "w") as f:
    for key in keys:
        value = os.environ[key]

        if "\\n" in value or "\\r" in value:
            raise ValueError("Invalid newline in " + key)

        value = value.replace("\\\\", "\\\\\\\\").replace('"', '\\\\"')

        f.write(key + '="' + value + '"\\n')

    f.write('DB_SSL_CA_PATH="/etc/ssl/certs/aws-rds-global-bundle.pem"\\n')
PY

                        chmod 600 /opt/foodebe/.env.production
                        chown jenkins:jenkins /opt/foodebe/.env.production

                        echo "Deployment completed"
                    '''
                }
            }
        }

        stage('Restart Application') {
            steps {
                echo 'Restarting Food Delivery service'

                sh '''
                    sudo /usr/bin/systemctl restart foodebe.service

                    sudo /usr/bin/systemctl status foodebe.service
                '''
            }
        }

        stage('Health Check') {
            steps {
                echo 'Checking application health'

                sh '''
                    for i in $(seq 1 12); do

                        if curl -fsS http://127.0.0.1:3000/ -o /dev/null; then
                            echo "Food Delivery application is healthy"
                            exit 0
                        fi

                        echo "Waiting for application..."
                        sleep 5
                    done

                    echo "Application health check failed"
                    exit 1
                '''
            }
        }
    }

    post {
        success {
            echo 'Food Delivery CI/CD pipeline completed successfully!'
        }

        failure {
            echo 'CI/CD pipeline failed. Check Jenkins console output.'
        }

        always {
            echo 'Food Delivery pipeline execution finished.'
        }
    }
}
