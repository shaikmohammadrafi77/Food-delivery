pipeline {
    agent any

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
                echo 'Running unit tests'
                sh 'bun run test'
            }
        }

        stage('Lint') {
            steps {
                echo 'Checking code quality'
                sh 'bun run lint'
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
